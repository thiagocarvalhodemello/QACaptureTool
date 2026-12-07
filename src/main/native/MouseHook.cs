// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

namespace QACaptureMouseHook {
    class Program {
        private const int WH_MOUSE_LL = 14;
        private const int WM_LBUTTONDOWN = 0x0201;
        private const int WM_RBUTTONDOWN = 0x0204;
        private const int WM_MBUTTONDOWN = 0x0207;

        private const int VK_LBUTTON = 0x01;
        private const int VK_RBUTTON = 0x02;
        private const int VK_MBUTTON = 0x04;
        private const int VK_CONTROL = 0x11;
        private const int SM_SWAPBUTTON = 23;

        [DllImport("user32.dll")]
        public static extern int GetSystemMetrics(int nIndex);

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT {
            public int X;
            public int Y;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSG {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public POINT pt;
        }

        [DllImport("user32.dll")]
        public static extern sbyte GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

        [DllImport("user32.dll")]
        public static extern bool TranslateMessage([In] ref MSG lpMsg);

        [DllImport("user32.dll")]
        public static extern IntPtr DispatchMessage([In] ref MSG lpMsg);

        private delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);
        private static readonly LowLevelMouseProc _mouseProc = HookCallback;
        private static IntPtr _hookId = IntPtr.Zero;

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelMouseProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr GetModuleHandle(string lpModuleName);

        [DllImport("user32.dll")]
        public static extern short GetAsyncKeyState(int vKey);

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("dwmapi.dll")]
        private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);

        private const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
        private static long _targetHwndVal = 0;
        private static string _lastWindowBoundsStr = "";

        private static long _lastLeftClickTime = 0;
        private static long _lastRightClickTime = 0;
        private static long _lastMiddleClickTime = 0;
        private static readonly object _syncLock = new object();

        public static void EmitClick(string button) {
            lock (_syncLock) {
                long now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                if (button == "left") {
                    if (now - _lastLeftClickTime < 60) return;
                    _lastLeftClickTime = now;
                } else if (button == "right") {
                    if (now - _lastRightClickTime < 60) return;
                    _lastRightClickTime = now;
                } else if (button == "middle") {
                    if (now - _lastMiddleClickTime < 60) return;
                    _lastMiddleClickTime = now;
                }
                Console.WriteLine("C:" + button);
                Console.Out.Flush();
            }
        }

        public static void EmitLocator() {
            Console.WriteLine("LOCATOR");
            Console.Out.Flush();
        }

        private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam) {
            if (nCode >= 0) {
                int msg = wParam.ToInt32();
                if (msg == WM_LBUTTONDOWN) {
                    EmitClick("left");
                } else if (msg == WM_RBUTTONDOWN) {
                    EmitClick("right");
                } else if (msg == WM_MBUTTONDOWN) {
                    EmitClick("middle");
                }
            }
            return CallNextHookEx(_hookId, nCode, wParam, lParam);
        }

        public static void Main(string[] args) {
            try {
                // Per-Monitor DPI Aware v2 (-4) so GetWindowRect / DwmGetWindowAttribute return physical pixels
                if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) {
                    SetProcessDPIAware();
                }
            } catch {
                try { SetProcessDPIAware(); } catch { }
            }

            Console.WriteLine("HOOK_READY");
            Console.Out.Flush();

            // 1. Parent process watcher (PID check)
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

            // 2. Standard input watcher (handles W:<hwnd> window tracking commands and exits cleanly on EOF)
            Thread stdinWatcher = new Thread(() => {
                try {
                    string line;
                    while ((line = Console.ReadLine()) != null) {
                        string trimmed = line.Trim();
                        if (trimmed.StartsWith("W:")) {
                            long hwndVal = 0;
                            long.TryParse(trimmed.Substring(2), out hwndVal);
                            Interlocked.Exchange(ref _targetHwndVal, hwndVal);
                            _lastWindowBoundsStr = "";
                        }
                    }
                } catch { }
                Environment.Exit(0);
            });
            stdinWatcher.IsBackground = true;
            stdinWatcher.Start();

            // 3. Dual-layer Poller thread (handles Double-CTRL locator AND serves as GetAsyncKeyState backup for clicks)
            Thread pollerThread = new Thread(() => {
                bool wasLDown = false;
                bool wasRDown = false;
                bool wasMDown = false;
                bool wasCtrlDown = false;
                long lastCtrlTime = 0;

                while (true) {
                    try {
                        bool swapped = GetSystemMetrics(SM_SWAPBUTTON) != 0;
                        int vKeyLeft = swapped ? VK_RBUTTON : VK_LBUTTON;
                        int vKeyRight = swapped ? VK_LBUTTON : VK_RBUTTON;

                        // Left click backup
                        bool isLDown = (GetAsyncKeyState(vKeyLeft) & 0x8000) != 0;
                        if (isLDown && !wasLDown) {
                            EmitClick("left");
                        }
                        wasLDown = isLDown;

                        // Right click backup
                        bool isRDown = (GetAsyncKeyState(vKeyRight) & 0x8000) != 0;
                        if (isRDown && !wasRDown) {
                            EmitClick("right");
                        }
                        wasRDown = isRDown;

                        // Middle click backup
                        bool isMDown = (GetAsyncKeyState(VK_MBUTTON) & 0x8000) != 0;
                        if (isMDown && !wasMDown) {
                            EmitClick("middle");
                        }
                        wasMDown = isMDown;

                        // Double-CTRL detection (within 500ms and > 50ms to ignore key auto-repeat)
                        bool isCtrlDown = (GetAsyncKeyState(VK_CONTROL) & 0x8000) != 0;
                        if (isCtrlDown && !wasCtrlDown) {
                            long now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                            if (now - lastCtrlTime < 500 && now - lastCtrlTime > 50) {
                                EmitLocator();
                                lastCtrlTime = 0;
                            } else {
                                lastCtrlTime = now;
                            }
                        }
                        wasCtrlDown = isCtrlDown;

                        // Track target window bounds when requested
                        long hwndVal = Interlocked.Read(ref _targetHwndVal);
                        if (hwndVal != 0) {
                            IntPtr hwnd = new IntPtr(hwndVal);
                            RECT rect;
                            bool gotRect = DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, out rect, Marshal.SizeOf(typeof(RECT))) == 0;
                            if (!gotRect) {
                                gotRect = GetWindowRect(hwnd, out rect);
                            }
                            if (gotRect) {
                                string wb = "WB:" + hwndVal + ":" + rect.Left + ":" + rect.Top + ":" + rect.Right + ":" + rect.Bottom;
                                if (wb != _lastWindowBoundsStr) {
                                    _lastWindowBoundsStr = wb;
                                    Console.WriteLine(wb);
                                    Console.Out.Flush();
                                }
                            }
                        }
                    } catch { }

                    Thread.Sleep(5);
                }
            });
            pollerThread.IsBackground = true;
            pollerThread.Start();

            // 4. Install WH_MOUSE_LL Low-Level Mouse Hook on the main message loop thread
            try {
                _hookId = SetWindowsHookEx(WH_MOUSE_LL, _mouseProc, GetModuleHandle(null), 0);
            } catch { }

            // 5. Standard Win32 Message Loop
            MSG msg;
            while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) {
                TranslateMessage(ref msg);
                DispatchMessage(ref msg);
            }

            if (_hookId != IntPtr.Zero) {
                try { UnhookWindowsHookEx(_hookId); } catch { }
            }
        }
    }
}
