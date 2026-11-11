using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

namespace QACaptureMouseHook {
    class Program {
        private const int VK_LBUTTON = 0x01;
        private const int VK_RBUTTON = 0x02;
        private const int VK_MBUTTON = 0x04;
        private const int VK_CONTROL = 0x11;

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT {
            public int X;
            public int Y;
        }

        [DllImport("user32.dll")]
        public static extern bool GetCursorPos(out POINT lpPoint);

        [DllImport("user32.dll")]
        public static extern short GetAsyncKeyState(int vKey);

        public static void Main(string[] args) {
            Console.WriteLine("HOOK_READY");
            Console.Out.Flush();

            // Watch parent process PID if passed as argument
            if (args.Length > 0) {
                int parentPid;
                if (int.TryParse(args[0], out parentPid) && parentPid > 0) {
                    Thread parentWatcher = new Thread(() => {
                        try {
                            Process parent = Process.GetProcessById(parentPid);
                            parent.WaitForExit();
                        } catch { }
                        Environment.Exit(0);
                    });
                    parentWatcher.IsBackground = true;
                    parentWatcher.Start();
                }
            }

            // Watch standard input: when parent process closes stdin or writes exit, terminate immediately
            Thread stdinWatcher = new Thread(() => {
                try {
                    while (Console.ReadLine() != null) { }
                } catch { }
                Environment.Exit(0);
            });
            stdinWatcher.IsBackground = true;
            stdinWatcher.Start();

            bool wasLDown = false;
            bool wasRDown = false;
            bool wasMDown = false;
            bool wasCtrlDown = false;
            long lastCtrlTime = 0;
            int lastX = -1, lastY = -1;

            while (true) {
                POINT pt;
                GetCursorPos(out pt);

                if (pt.X != lastX || pt.Y != lastY) {
                    lastX = pt.X;
                    lastY = pt.Y;
                    Console.WriteLine("M:" + lastX + ":" + lastY);
                    Console.Out.Flush();
                }

                // Left click detection
                bool isLDown = (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0;
                if (isLDown && !wasLDown) {
                    Console.WriteLine("C:left:" + pt.X + ":" + pt.Y);
                    Console.Out.Flush();
                }
                wasLDown = isLDown;

                // Right click detection
                bool isRDown = (GetAsyncKeyState(VK_RBUTTON) & 0x8000) != 0;
                if (isRDown && !wasRDown) {
                    Console.WriteLine("C:right:" + pt.X + ":" + pt.Y);
                    Console.Out.Flush();
                }
                wasRDown = isRDown;

                // Middle click detection
                bool isMDown = (GetAsyncKeyState(VK_MBUTTON) & 0x8000) != 0;
                if (isMDown && !wasMDown) {
                    Console.WriteLine("C:middle:" + pt.X + ":" + pt.Y);
                    Console.Out.Flush();
                }
                wasMDown = isMDown;

                // Double-CTRL detection (within 500ms and > 50ms to ignore key auto-repeat)
                bool isCtrlDown = (GetAsyncKeyState(VK_CONTROL) & 0x8000) != 0;
                if (isCtrlDown && !wasCtrlDown) {
                    long now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                    if (now - lastCtrlTime < 500 && now - lastCtrlTime > 50) {
                        Console.WriteLine("LOCATOR:" + pt.X + ":" + pt.Y);
                        Console.Out.Flush();
                        lastCtrlTime = 0;
                    } else {
                        lastCtrlTime = now;
                    }
                }
                wasCtrlDown = isCtrlDown;

                Thread.Sleep(10); // 100 Hz polling: ultra-responsive (<10ms latency) and 0% CPU
            }
        }
    }
}
