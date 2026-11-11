using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace QACaptureMouseHook {
    class Program {
        private const int WH_MOUSE_LL = 14;
        private const int WH_KEYBOARD_LL = 13;

        private const int WM_MOUSEMOVE = 0x0200;
        private const int WM_LBUTTONDOWN = 0x0201;
        private const int WM_RBUTTONDOWN = 0x0204;
        private const int WM_MBUTTONDOWN = 0x0207;

        private const int WM_KEYDOWN = 0x0100;
        private const int WM_SYSKEYDOWN = 0x0104;
        private const int VK_LCONTROL = 0xA2;
        private const int VK_RCONTROL = 0xA3;
        private const int VK_CONTROL = 0x11;

        private static LowLevelMouseProc _mouseProc = MouseHookCallback;
        private static LowLevelKeyboardProc _kbdProc = KeyboardHookCallback;
        private static IntPtr _mouseHookID = IntPtr.Zero;
        private static IntPtr _kbdHookID = IntPtr.Zero;

        private static long _lastCtrlTime = 0;
        private static int _lastX = -1;
        private static int _lastY = -1;
        private static long _lastMoveTick = 0;

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT {
            public int x;
            public int y;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MSLLHOOKSTRUCT {
            public POINT pt;
            public uint mouseData;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct KBDLLHOOKSTRUCT {
            public uint vkCode;
            public uint scanCode;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        public static void Main(string[] args) {
            _mouseHookID = SetMouseHook(_mouseProc);
            _kbdHookID = SetKeyboardHook(_kbdProc);

            Console.WriteLine("HOOK_READY");
            Console.Out.Flush();

            // Thread to listen for stdin close/exit command from parent Node process
            Thread stdinWatcher = new Thread(() => {
                try {
                    while (Console.ReadLine() != null) { }
                } catch { }
                Application.Exit();
            });
            stdinWatcher.IsBackground = true;
            stdinWatcher.Start();

            Application.Run();

            if (_mouseHookID != IntPtr.Zero) UnhookWindowsHookEx(_mouseHookID);
            if (_kbdHookID != IntPtr.Zero) UnhookWindowsHookEx(_kbdHookID);
        }

        private static IntPtr SetMouseHook(LowLevelMouseProc proc) {
            using (Process curProcess = Process.GetCurrentProcess())
            using (ProcessModule curModule = curProcess.MainModule) {
                return SetWindowsHookEx(WH_MOUSE_LL, proc, GetModuleHandle(curModule.ModuleName), 0);
            }
        }

        private static IntPtr SetKeyboardHook(LowLevelKeyboardProc proc) {
            using (Process curProcess = Process.GetCurrentProcess())
            using (ProcessModule curModule = curProcess.MainModule) {
                return SetWindowsHookEx(WH_KEYBOARD_LL, proc, GetModuleHandle(curModule.ModuleName), 0);
            }
        }

        private delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);
        private delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

        private static IntPtr MouseHookCallback(int nCode, IntPtr wParam, IntPtr lParam) {
            if (nCode >= 0) {
                int msg = wParam.ToInt32();
                MSLLHOOKSTRUCT hookStruct = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));

                if (msg == WM_MOUSEMOVE) {
                    long now = Stopwatch.GetTimestamp();
                    long diffMs = (now - _lastMoveTick) * 1000 / Stopwatch.Frequency;
                    if ((hookStruct.pt.x != _lastX || hookStruct.pt.y != _lastY) && diffMs >= 14) {
                        _lastX = hookStruct.pt.x;
                        _lastY = hookStruct.pt.y;
                        _lastMoveTick = now;
                        Console.WriteLine("M:" + _lastX + ":" + _lastY);
                    }
                } else if (msg == WM_LBUTTONDOWN) {
                    _lastX = hookStruct.pt.x;
                    _lastY = hookStruct.pt.y;
                    Console.WriteLine("C:left:" + hookStruct.pt.x + ":" + hookStruct.pt.y);
                    Console.Out.Flush();
                } else if (msg == WM_RBUTTONDOWN) {
                    _lastX = hookStruct.pt.x;
                    _lastY = hookStruct.pt.y;
                    Console.WriteLine("C:right:" + hookStruct.pt.x + ":" + hookStruct.pt.y);
                    Console.Out.Flush();
                } else if (msg == WM_MBUTTONDOWN) {
                    _lastX = hookStruct.pt.x;
                    _lastY = hookStruct.pt.y;
                    Console.WriteLine("C:middle:" + hookStruct.pt.x + ":" + hookStruct.pt.y);
                    Console.Out.Flush();
                }
            }
            return CallNextHookEx(_mouseHookID, nCode, wParam, lParam);
        }

        private static IntPtr KeyboardHookCallback(int nCode, IntPtr wParam, IntPtr lParam) {
            if (nCode >= 0) {
                int msg = wParam.ToInt32();
                if (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN) {
                    KBDLLHOOKSTRUCT kbd = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
                    if (kbd.vkCode == VK_LCONTROL || kbd.vkCode == VK_RCONTROL || kbd.vkCode == VK_CONTROL) {
                        long now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                        if (now - _lastCtrlTime < 500 && now - _lastCtrlTime > 50) {
                            Console.WriteLine("LOCATOR:" + _lastX + ":" + _lastY);
                            Console.Out.Flush();
                            _lastCtrlTime = 0;
                        } else {
                            _lastCtrlTime = now;
                        }
                    }
                }
            }
            return CallNextHookEx(_kbdHookID, nCode, wParam, lParam);
        }

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelMouseProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr GetModuleHandle(string lpModuleName);
    }
}
