// C# for the overlay's sensors, compiled into the same helper DLL as the rest (src/ps.js). It only reads and prints what it
// finds; src/batteries.js works out what it means, so that part can be checked without the hardware.
// C# 5 only, like ps.js.
module.exports = String.raw`
// How busy the graphics card is, from Windows' own "GPU Engine" counters (what Task Manager shows). Works the same for
// AMD, Intel and NVIDIA. Prints  G|percent  : the busiest engine, all programs together.
public static class NXGpu {
  [DllImport("pdh.dll", CharSet = CharSet.Unicode)] static extern uint PdhOpenQueryW(string src, IntPtr user, out IntPtr q);
  [DllImport("pdh.dll", CharSet = CharSet.Unicode)] static extern uint PdhAddEnglishCounterW(IntPtr q, string path, IntPtr user, out IntPtr c);
  [DllImport("pdh.dll")] static extern uint PdhCollectQueryData(IntPtr q);
  [DllImport("pdh.dll", CharSet = CharSet.Unicode)] static extern uint PdhGetFormattedCounterArrayW(IntPtr c, uint fmt, ref uint size, ref uint count, IntPtr buf);
  [StructLayout(LayoutKind.Explicit, Size = 16)] struct VALUE { [FieldOffset(0)] public uint Status; [FieldOffset(8)] public double Num; }
  [StructLayout(LayoutKind.Sequential)] struct ITEM { public IntPtr Name; public VALUE V; }

  public static void Watch(int ms, System.IO.TextWriter w) {
    IntPtr q, c;
    if (PdhOpenQueryW(null, IntPtr.Zero, out q) != 0 || PdhAddEnglishCounterW(q, "\\GPU Engine(*)\\Utilization Percentage", IntPtr.Zero, out c) != 0) return;
    PdhCollectQueryData(q);
    while (true) {
      System.Threading.Thread.Sleep(ms);
      if (PdhCollectQueryData(q) != 0) continue;
      uint size = 0, count = 0;
      PdhGetFormattedCounterArrayW(c, 0x200, ref size, ref count, IntPtr.Zero);
      if (size == 0) continue;
      IntPtr buf = Marshal.AllocHGlobal((int)size);
      try {
        if (PdhGetFormattedCounterArrayW(c, 0x200, ref size, ref count, buf) != 0) continue;
        var engines = new Dictionary<string, double>();
        int step = Marshal.SizeOf(typeof(ITEM));
        for (int i = 0; i < count; i++) {
          var it = (ITEM)Marshal.PtrToStructure(new IntPtr(buf.ToInt64() + (long)i * step), typeof(ITEM));
          if (it.V.Status > 1) continue; // 0 and 1 are valid readings
          string name = Marshal.PtrToStringUni(it.Name); // pid_123_luid_0x..._0x..._phys_0_eng_0_engtype_3D
          int at = name.IndexOf("luid_"); if (at < 0) continue;
          double sum; engines.TryGetValue(name.Substring(at), out sum);
          engines[name.Substring(at)] = sum + it.V.Num;
        }
        double max = 0; foreach (var v in engines.Values) max = Math.Max(max, v);
        w.WriteLine("G|" + (int)Math.Round(Math.Min(100, max))); w.Flush();
      } finally { Marshal.FreeHGlobal(buf); }
    }
  }
}

// Everything that can tell its battery level. Each reader prints its own kind of line; one that fails never stops the others.
// To support another vendor: add a reader here and a provider for its lines in src/batteries.js.
public static class NXDevices {
  delegate void Reader(System.IO.TextWriter w);

  public static void Watch(int ms, bool wake, System.IO.TextWriter w) {
    var readers = new Reader[] { PnpNodes, x => PlayStation(x, wake), XInput };
    while (true) {
      foreach (var r in readers) { try { r(w); } catch (System.IO.IOException) { return; } catch (Exception) { } }
      w.WriteLine("END"); w.Flush();
      System.Threading.Thread.Sleep(ms);
    }
  }

  // ----- Windows' device list -----
  [StructLayout(LayoutKind.Sequential)] struct DEVINFO { public int Size; public Guid Class; public uint Inst; public IntPtr Reserved; }
  [StructLayout(LayoutKind.Sequential)] struct IFACE { public int Size; public Guid Class; public int Flags; public IntPtr Reserved; }
  [StructLayout(LayoutKind.Sequential)] struct KEY { public Guid Fmt; public uint Pid; public KEY(string g, uint p) { Fmt = new Guid(g); Pid = p; } }
  [DllImport("setupapi.dll", CharSet = CharSet.Unicode)] static extern IntPtr SetupDiGetClassDevsW(IntPtr cls, string en, IntPtr wnd, int flags);
  [DllImport("setupapi.dll", CharSet = CharSet.Unicode)] static extern IntPtr SetupDiGetClassDevsW(ref Guid cls, string en, IntPtr wnd, int flags);
  [DllImport("setupapi.dll")] static extern bool SetupDiEnumDeviceInfo(IntPtr set, int i, ref DEVINFO d);
  [DllImport("setupapi.dll")] static extern bool SetupDiDestroyDeviceInfoList(IntPtr set);
  [DllImport("setupapi.dll", CharSet = CharSet.Unicode)] static extern bool SetupDiGetDeviceInstanceIdW(IntPtr set, ref DEVINFO d, StringBuilder id, int size, IntPtr need);
  [DllImport("setupapi.dll", CharSet = CharSet.Unicode)] static extern bool SetupDiGetDevicePropertyW(IntPtr set, ref DEVINFO d, ref KEY k, out uint type, byte[] buf, int size, out int need, int flags);
  [DllImport("setupapi.dll")] static extern bool SetupDiEnumDeviceInterfaces(IntPtr set, IntPtr d, ref Guid cls, int i, ref IFACE f);
  [DllImport("setupapi.dll", CharSet = CharSet.Unicode)] static extern bool SetupDiGetDeviceInterfaceDetailW(IntPtr set, ref IFACE f, IntPtr detail, int size, out int need, IntPtr d);

  static byte[] Prop(IntPtr set, ref DEVINFO d, KEY k) {
    uint type; int need; var buf = new byte[1024];
    if (!SetupDiGetDevicePropertyW(set, ref d, ref k, out type, buf, buf.Length, out need, 0)) return null;
    Array.Resize(ref buf, need); return buf;
  }
  static string Text(byte[] b) { return b == null ? "" : Encoding.Unicode.GetString(b).TrimEnd('\0').Replace('\0', ' ').Replace('|', '/'); }

  // N|container|instance id|class|name|battery|connected|hardware ids   for every part of every Bluetooth device. One device
  // is many "parts" to Windows (sound, hands-free, buttons...); the container id is what they have in common.
  static void PnpNodes(System.IO.TextWriter w) {
    var kBattery = new KEY("104EA319-6EE2-4701-BD47-8DDBF425BBE5", 2);
    var kConnected = new KEY("83DA6326-97A6-4088-9453-A1923F573B29", 15);
    var kContainer = new KEY("8C7ED206-3F8A-4827-B3AB-AE9E1FAEFC6C", 2);
    const string DEV = "A45C254E-DF1C-4EFD-8020-67D146A850E0";
    IntPtr set = SetupDiGetClassDevsW(IntPtr.Zero, null, IntPtr.Zero, 2 | 4); // present, every class
    if (set == new IntPtr(-1)) return;
    try {
      var lines = new List<KeyValuePair<string, string>>(); var bt = new HashSet<string>();
      var d = new DEVINFO(); d.Size = Marshal.SizeOf(typeof(DEVINFO));
      for (int i = 0; SetupDiEnumDeviceInfo(set, i, ref d); i++) {
        var c = Prop(set, ref d, kContainer); if (c == null || c.Length != 16) continue;
        string box = new Guid(c).ToString();
        if (box.EndsWith("ffff-ffffffffffff")) continue; // the PC itself
        var id = new StringBuilder(400); SetupDiGetDeviceInstanceIdW(set, ref d, id, id.Capacity, IntPtr.Zero);
        string inst = id.ToString();
        if (inst.StartsWith("BTH", StringComparison.OrdinalIgnoreCase)) bt.Add(box);
        else if (!inst.StartsWith("HID", StringComparison.OrdinalIgnoreCase)) continue;
        var pct = Prop(set, ref d, kBattery); var on = Prop(set, ref d, kConnected);
        string name = Text(Prop(set, ref d, new KEY(DEV, 14))); if (name == "") name = Text(Prop(set, ref d, new KEY(DEV, 2)));
        lines.Add(new KeyValuePair<string, string>(box, "N|" + box + "|" + inst + "|" + Text(Prop(set, ref d, new KEY(DEV, 9))) + "|" + name + "|"
          + (pct != null && pct.Length > 0 ? pct[0].ToString() : "") + "|" + (on != null && on.Length > 0 ? (on[0] != 0 ? "1" : "0") : "") + "|" + Text(Prop(set, ref d, new KEY(DEV, 3)))));
      }
      foreach (var l in lines) if (bt.Contains(l.Key)) w.WriteLine(l.Value);
    } finally { SetupDiDestroyDeviceInfoList(set); }
  }

  // ----- PlayStation controllers: the battery is in the input report they send all the time -----
  [StructLayout(LayoutKind.Sequential)] struct ATTR { public int Size; public ushort Vid, Pid, Ver; }
  [StructLayout(LayoutKind.Sequential, Size = 64)] struct CAPS { public ushort Usage, Page, In, Out, Feature; }
  [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid g);
  [DllImport("hid.dll")] static extern bool HidD_GetAttributes(Microsoft.Win32.SafeHandles.SafeFileHandle h, ref ATTR a);
  [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(Microsoft.Win32.SafeHandles.SafeFileHandle h, out IntPtr p);
  [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr p);
  [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr p, out CAPS c);
  [DllImport("hid.dll")] static extern bool HidD_GetFeature(Microsoft.Win32.SafeHandles.SafeFileHandle h, byte[] buf, int len);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(string path, uint access, uint share, IntPtr sec, uint how, uint flags, IntPtr t);

  static List<string> HidPaths(string part) {
    var list = new List<string>(); Guid g; HidD_GetHidGuid(out g);
    IntPtr set = SetupDiGetClassDevsW(ref g, null, IntPtr.Zero, 2 | 16);
    if (set == new IntPtr(-1)) return list;
    var f = new IFACE(); f.Size = Marshal.SizeOf(typeof(IFACE));
    for (int i = 0; SetupDiEnumDeviceInterfaces(set, IntPtr.Zero, ref g, i, ref f); i++) {
      int need; SetupDiGetDeviceInterfaceDetailW(set, ref f, IntPtr.Zero, 0, out need, IntPtr.Zero);
      if (need <= 0) continue;
      IntPtr buf = Marshal.AllocHGlobal(need);
      Marshal.WriteInt32(buf, IntPtr.Size == 8 ? 8 : 6);
      if (SetupDiGetDeviceInterfaceDetailW(set, ref f, buf, need, out need, IntPtr.Zero)) {
        string p = Marshal.PtrToStringUni(new IntPtr(buf.ToInt64() + 4));
        if (p.IndexOf(part, StringComparison.OrdinalIgnoreCase) >= 0) list.Add(p);
      }
      Marshal.FreeHGlobal(buf);
    }
    SetupDiDestroyDeviceInfoList(set);
    return list;
  }

  // H|vid|pid|report length|first 64 bytes as hex   for each Sony controller. Only listens. Over Bluetooth a controller sends a
  // short report without its battery until some program asks for more; with wake on, Nexus is that program.
  static void PlayStation(System.IO.TextWriter w, bool wake) {
    foreach (string path in HidPaths("054c")) {
      using (var h = CreateFileW(path, 0x80000000, 3, IntPtr.Zero, 3, 0x40000000, IntPtr.Zero)) {
        if (h.IsInvalid) continue; // in exclusive use (DS4Windows can do that)
        var a = new ATTR(); a.Size = Marshal.SizeOf(typeof(ATTR));
        IntPtr pre; CAPS caps;
        if (!HidD_GetAttributes(h, ref a) || !HidD_GetPreparsedData(h, out pre)) continue;
        HidP_GetCaps(pre, out caps); HidD_FreePreparsedData(pre);
        if (caps.Page != 1 || caps.Usage != 5 || caps.In < 10) continue;
        byte[] rep = null;
        using (var s = new System.IO.FileStream(h, System.IO.FileAccess.Read, 1, true)) {
          for (int i = 0; i < 12; i++) {
            var buf = new byte[caps.In];
            var r = s.BeginRead(buf, 0, buf.Length, null, null);
            if (!r.AsyncWaitHandle.WaitOne(300)) break;
            if (s.EndRead(r) < 10) break;
            rep = buf;
            if (buf[0] != 1 || caps.In == 64) break; // the full report
            if (!wake) break;
            if (i == 0) { var ask = new byte[Math.Max(caps.Feature, (ushort)41)]; ask[0] = 5; HidD_GetFeature(h, ask, ask.Length); }
          }
        }
        if (rep != null) w.WriteLine("H|" + a.Vid.ToString("x4") + "|" + a.Pid.ToString("x4") + "|" + caps.In + "|" + BitConverter.ToString(rep, 0, Math.Min(64, rep.Length)).Replace("-", ""));
      }
    }
  }

  // ----- Xbox controllers: Windows only says empty, low, medium or full -----
  [StructLayout(LayoutKind.Sequential)] struct XBATT { public byte Type, Level; }
  [StructLayout(LayoutKind.Sequential, Size = 64)] struct XCAPS { public uint A, B, C, D, E; public ushort Vid, Pid; } // 20 bytes of ordinary capabilities first
  [DllImport("xinput1_4.dll")] static extern uint XInputGetBatteryInformation(uint pad, byte dev, out XBATT b);
  [DllImport("xinput1_4.dll", EntryPoint = "#108")] static extern uint XInputGetCapabilitiesEx(uint one, uint pad, uint flags, out XCAPS c);

  // X|slot|vid|pid|battery type|level
  static void XInput(System.IO.TextWriter w) {
    for (uint i = 0; i < 4; i++) {
      XBATT b; if (XInputGetBatteryInformation(i, 0, out b) != 0 || b.Type == 0) continue;
      var c = new XCAPS(); try { XInputGetCapabilitiesEx(1, i, 0, out c); } catch (EntryPointNotFoundException) { }
      w.WriteLine("X|" + i + "|" + c.Vid.ToString("x4") + "|" + c.Pid.ToString("x4") + "|" + b.Type + "|" + b.Level);
    }
  }
}
`;
