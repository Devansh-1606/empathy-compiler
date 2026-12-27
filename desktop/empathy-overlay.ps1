param(
    [Parameter(Mandatory = $true)]
    [string]$ApiUrl
)

Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase, System.Windows.Forms, System.Drawing

$win32Code = @"
using System;
using System.Runtime.InteropServices;
using System.Threading;

public static class EmpathyWin32 {
    public const int WM_HOTKEY = 0x0312;
    public const uint MOD_CONTROL = 0x0002;
    public const uint MOD_SHIFT = 0x0004;
    public const uint MOD_NOREPEAT = 0x4000;
    public const uint VK_N = 0x4E;

    private const uint INPUT_KEYBOARD = 1;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const ushort VK_SHIFT = 0x10;
    private const ushort VK_CONTROL = 0x11;
    private const ushort VK_MENU = 0x12;
    private const ushort VK_C = 0x43;
    private const ushort VK_V = 0x56;
    private const ushort VK_Z = 0x5A;
    private const ushort VK_LEFT = 0x25;
    private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MOUSEINPUT {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct KEYBDINPUT {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct HARDWAREINPUT {
        public uint uMsg;
        public ushort wParamL;
        public ushort wParamH;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct INPUTUNION {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public HARDWAREINPUT hi;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct INPUT {
        public uint type;
        public INPUTUNION u;
    }

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

    [DllImport("user32.dll")]
    private static extern bool BringWindowToTop(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll")]
    private static extern void SwitchToThisWindow(IntPtr hWnd, bool fAltTab);

    private static bool IsKeyDown(int vk) {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    private static INPUT MakeKey(ushort vk, uint flags) {
        INPUT input = new INPUT();
        input.type = INPUT_KEYBOARD;
        input.u.ki = new KEYBDINPUT {
            wVk = vk,
            wScan = 0,
            dwFlags = flags,
            time = 0,
            dwExtraInfo = IntPtr.Zero
        };
        return input;
    }

    public static void WaitShortcutRelease() {
        int elapsed = 0;
        while (elapsed < 220) {
            if (!IsKeyDown(VK_SHIFT) && !IsKeyDown((int)VK_N) && !IsKeyDown(VK_MENU)) {
                break;
            }
            Thread.Sleep(12);
            elapsed += 12;
        }
        var releases = new System.Collections.Generic.List<INPUT>();
        if (IsKeyDown(VK_SHIFT)) releases.Add(MakeKey(VK_SHIFT, KEYEVENTF_KEYUP));
        if (IsKeyDown((int)VK_N)) releases.Add(MakeKey((ushort)VK_N, KEYEVENTF_KEYUP));
        if (IsKeyDown(VK_CONTROL)) releases.Add(MakeKey(VK_CONTROL, KEYEVENTF_KEYUP));
        if (releases.Count > 0) {
            SendInput((uint)releases.Count, releases.ToArray(), Marshal.SizeOf(typeof(INPUT)));
            Thread.Sleep(15);
        }
    }

    private static void SendKeyReliable(ushort vk, uint flags) {
        INPUT input = MakeKey(vk, flags);
        int size = Marshal.SizeOf(typeof(INPUT));
        for (int attempt = 0; attempt < 12; attempt++) {
            if (SendInput(1, new INPUT[] { input }, size) == 1) return;
            Thread.Sleep(3);
        }
    }

    public static void SendCtrlCombo(ushort keyVk) {
        SendKeyReliable(VK_CONTROL, 0);
        Thread.Sleep(3);
        SendKeyReliable(keyVk, 0);
        Thread.Sleep(3);
        SendKeyReliable(keyVk, KEYEVENTF_KEYUP);
        Thread.Sleep(3);
        SendKeyReliable(VK_CONTROL, KEYEVENTF_KEYUP);
    }

    public static void SendCtrlC() {
        WaitShortcutRelease();
        SendCtrlCombo(VK_C);
    }

    public static void SendCtrlV() {
        SendCtrlCombo(VK_V);
    }

    public static void SendCtrlZ() {
        SendCtrlCombo(VK_Z);
    }

    public static void SendShiftLeft(int count) {
        if (count <= 0) return;
        SendKeyReliable(VK_SHIFT, 0);
        for (int i = 0; i < count; i++) {
            SendKeyReliable(VK_LEFT, KEYEVENTF_EXTENDEDKEY);
            SendKeyReliable(VK_LEFT, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP);
            // Paced so the target edit control never drops keys on a long selection.
            Thread.Sleep(4);
        }
        SendKeyReliable(VK_SHIFT, KEYEVENTF_KEYUP);
        Thread.Sleep(30);
    }

    public static bool ForceForeground(IntPtr hWnd) {
        if (hWnd == IntPtr.Zero) return false;
        if (GetForegroundWindow() == hWnd) return true;
        // Direct request first: works whenever our own overlay is the foreground process,
        // which is the usual case, and avoids injecting modifier keys into the target app.
        SetForegroundWindow(hWnd);
        Thread.Sleep(40);
        if (GetForegroundWindow() == hWnd) return true;

        IntPtr fg = GetForegroundWindow();
        uint fgPid;
        uint fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out fgPid) : 0;
        uint curThread = GetCurrentThreadId();
        bool attached = false;
        if (fgThread != 0 && fgThread != curThread) {
            attached = AttachThreadInput(curThread, fgThread, true);
        }
        try {
            BringWindowToTop(hWnd);
            SetForegroundWindow(hWnd);
        } finally {
            if (attached) AttachThreadInput(curThread, fgThread, false);
        }
        Thread.Sleep(45);
        if (GetForegroundWindow() != hWnd) {
            SwitchToThisWindow(hWnd, true);
            Thread.Sleep(45);
        }
        return GetForegroundWindow() == hWnd;
    }
}
"@

$inputWatcherCode = @"
using System;
using System.Runtime.InteropServices;

public static class InputWatcher {
    public delegate bool FilterDelegate(int eventId, int x, int y, int flags);
    private delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

    private const int WH_KEYBOARD_LL = 13;
    private const int WH_MOUSE_LL = 14;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;
    private const int WM_LBUTTONDOWN = 0x0201;
    private const int WM_LBUTTONUP = 0x0202;
    private const int WM_RBUTTONDOWN = 0x0204;
    private const int WM_RBUTTONUP = 0x0205;
    private const int WM_MBUTTONDOWN = 0x0207;
    private const int WM_MBUTTONUP = 0x0208;
    private const uint LLKHF_INJECTED = 0x10;
    private const uint LLKHF_LOWER_IL_INJECTED = 0x02;
    private const uint INPUT_MOUSE = 0;
    private const uint INPUT_KEYBOARD = 1;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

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

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KEYBDINPUT {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct INPUTUNION {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT {
        public uint type;
        public INPUTUNION u;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll")]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    private static extern IntPtr GetModuleHandle(string lpModuleName);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);

    [DllImport("user32.dll")]
    private static extern IntPtr WindowFromPoint(POINT pt);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    private static IntPtr mouseHook = IntPtr.Zero;
    private static IntPtr keyHook = IntPtr.Zero;
    private static HookProc mouseProc = null;
    private static HookProc keyProc = null;
    private static FilterDelegate filter = null;
    private static int pendingKind = 0; // 1 = mouse button down, 2 = key down
    private static int pendingMouseButton = 0;
    private static int pendingVk = 0;
    private static int pendingScan = 0;
    private static int pendingKeyFlags = 0;
    private static bool pendingUpSeen = false;

    public static bool Enabled = false;

    public static bool Install(FilterDelegate f) {
        filter = f;
        IntPtr hMod = GetModuleHandle(null);
        mouseProc = MouseHook;
        keyProc = KeyHook;
        mouseHook = SetWindowsHookEx(WH_MOUSE_LL, mouseProc, hMod, 0);
        keyHook = SetWindowsHookEx(WH_KEYBOARD_LL, keyProc, hMod, 0);
        return mouseHook != IntPtr.Zero && keyHook != IntPtr.Zero;
    }

    public static void SetEnabled(bool enabled) {
        Enabled = enabled;
    }

    public static bool IsOwnWindowAtPoint(int x, int y) {
        POINT pt; pt.X = x; pt.Y = y;
        IntPtr h = WindowFromPoint(pt);
        if (h == IntPtr.Zero) return false;
        uint pid;
        GetWindowThreadProcessId(h, out pid);
        return pid == (uint)System.Diagnostics.Process.GetCurrentProcess().Id;
    }

    public static bool IsOwnWindowForeground() {
        IntPtr h = GetForegroundWindow();
        if (h == IntPtr.Zero) return false;
        uint pid;
        GetWindowThreadProcessId(h, out pid);
        return pid == (uint)System.Diagnostics.Process.GetCurrentProcess().Id;
    }

    public static bool IsControlDown() {
        return (GetAsyncKeyState(0x11) & 0x8000) != 0;
    }

    public static void ClearPending() {
        pendingKind = 0;
        pendingUpSeen = false;
    }

    private static IntPtr MouseHook(int nCode, IntPtr wParam, IntPtr lParam) {
        if (nCode >= 0 && Enabled) {
            int msg = wParam.ToInt32();
            int downButton = 0;
            int upButton = 0;
            if (msg == WM_LBUTTONDOWN) downButton = 1;
            else if (msg == WM_RBUTTONDOWN) downButton = 2;
            else if (msg == WM_MBUTTONDOWN) downButton = 3;
            else if (msg == WM_LBUTTONUP) upButton = 1;
            else if (msg == WM_RBUTTONUP) upButton = 2;
            else if (msg == WM_MBUTTONUP) upButton = 3;
            if (downButton != 0 || upButton != 0) {
                MSLLHOOKSTRUCT data = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));
                // Never intercept our own replayed/injected input.
                if ((data.flags & LLKHF_INJECTED) != 0) {
                    return CallNextHookEx(mouseHook, nCode, wParam, lParam);
                }
                if (downButton != 0) {
                    if (pendingKind != 0) return (IntPtr)1;
                    if (filter != null && filter(downButton, data.pt.X, data.pt.Y, 0)) {
                        pendingKind = 1;
                        pendingMouseButton = downButton;
                        pendingUpSeen = false;
                        return (IntPtr)1;
                    }
                } else {
                    if (pendingKind == 1 && pendingMouseButton == upButton) {
                        pendingUpSeen = true;
                        return (IntPtr)1;
                    }
                }
            }
        }
        return CallNextHookEx(mouseHook, nCode, wParam, lParam);
    }

    private static IntPtr KeyHook(int nCode, IntPtr wParam, IntPtr lParam) {
        if (nCode >= 0 && Enabled) {
            int msg = wParam.ToInt32();
            bool isDown = (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN);
            bool isUp = (msg == WM_KEYUP || msg == WM_SYSKEYUP);
            if (isDown || isUp) {
                KBDLLHOOKSTRUCT data = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
                // Never intercept our own replayed/injected input.
                if ((data.flags & (LLKHF_INJECTED | LLKHF_LOWER_IL_INJECTED)) != 0) {
                    return CallNextHookEx(keyHook, nCode, wParam, lParam);
                }
                if (isDown) {
                    if (pendingKind != 0) return (IntPtr)1;
                    if (filter != null && filter(1000 + (int)data.vkCode, 0, 0, (int)data.flags)) {
                        pendingKind = 2;
                        pendingVk = (int)data.vkCode;
                        pendingScan = (int)data.scanCode;
                        pendingKeyFlags = (int)data.flags;
                        pendingUpSeen = false;
                        return (IntPtr)1;
                    }
                } else {
                    if (pendingKind == 2 && (int)data.vkCode == pendingVk) {
                        pendingUpSeen = true;
                        return (IntPtr)1;
                    }
                }
            }
        }
        return CallNextHookEx(keyHook, nCode, wParam, lParam);
    }

    public static void ReplayPending() {
        int kind = pendingKind;
        int button = pendingMouseButton;
        int vk = pendingVk;
        int scan = pendingScan;
        int keyFlags = pendingKeyFlags;
        bool upSeen = pendingUpSeen;
        pendingKind = 0;
        pendingUpSeen = false;
        int size = Marshal.SizeOf(typeof(INPUT));
        if (kind == 1) {
            uint flags = 0;
            uint upFlags = 0;
            if (button == 1) { flags = 0x0002; upFlags = 0x0004; }       // LEFTDOWN / LEFTUP
            else if (button == 2) { flags = 0x0008; upFlags = 0x0010; }  // RIGHTDOWN / RIGHTUP
            else if (button == 3) { flags = 0x0020; upFlags = 0x0040; }  // MIDDLEDOWN / MIDDLEUP
            INPUT down = new INPUT();
            down.type = INPUT_MOUSE;
            down.u.mi.dwFlags = flags;
            SendInput(1, new INPUT[] { down }, size);
            if (upSeen) {
                System.Threading.Thread.Sleep(15);
                INPUT up = new INPUT();
                up.type = INPUT_MOUSE;
                up.u.mi.dwFlags = upFlags;
                SendInput(1, new INPUT[] { up }, size);
            }
        } else if (kind == 2) {
            uint flags = 0;
            if ((keyFlags & 0x01) != 0) flags |= KEYEVENTF_EXTENDEDKEY;
            INPUT down = new INPUT();
            down.type = INPUT_KEYBOARD;
            down.u.ki.wVk = (ushort)vk;
            down.u.ki.wScan = (ushort)scan;
            down.u.ki.dwFlags = flags;
            SendInput(1, new INPUT[] { down }, size);
            if (upSeen) {
                System.Threading.Thread.Sleep(15);
                INPUT up = new INPUT();
                up.type = INPUT_KEYBOARD;
                up.u.ki.wVk = (ushort)vk;
                up.u.ki.wScan = (ushort)scan;
                up.u.ki.dwFlags = flags | KEYEVENTF_KEYUP;
                SendInput(1, new INPUT[] { up }, size);
            }
        }
    }
}
"@

Add-Type -TypeDefinition $win32Code
Add-Type -TypeDefinition $inputWatcherCode

# Helper functions for safe clipboard access (with retries against transient locks)
function Get-ClipboardTextSafe {
    for ($i = 0; $i -lt 4; $i++) {
        try {
            if ([System.Windows.Clipboard]::ContainsText()) {
                return [System.Windows.Clipboard]::GetText()
            }
            return $null
        } catch {
            Start-Sleep -Milliseconds 15
        }
    }
    return $null
}

function Set-ClipboardTextSafe([string]$Text) {
    for ($i = 0; $i -lt 4; $i++) {
        try {
            if ([string]::IsNullOrEmpty($Text)) {
                [System.Windows.Clipboard]::Clear()
            } else {
                [System.Windows.Clipboard]::SetText($Text)
            }
            return $true
        } catch {
            Start-Sleep -Milliseconds 15
        }
    }
    return $false
}

# Light "paper and sage" theme. High-contrast ink on warm neutrals with calm green accents.
[xml]$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Empathy Compiler"
        Width="420" Height="78"
        SizeToContent="Height"
        WindowStyle="None"
        AllowsTransparency="True"
        Background="Transparent"
        Topmost="True"
        ShowInTaskbar="False"
        ResizeMode="NoResize"
        FontFamily="Segoe UI"
        UseLayoutRounding="True"
        SnapsToDevicePixels="True"
        TextOptions.TextFormattingMode="Display">

    <Window.Resources>
        <Style x:Key="BaseButton" TargetType="Button">
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="BorderThickness" Value="1"/>
            <Setter Property="FocusVisualStyle" Value="{x:Null}"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="Button">
                        <Border x:Name="Bd" CornerRadius="14"
                                Background="{TemplateBinding Background}"
                                BorderBrush="{TemplateBinding BorderBrush}"
                                BorderThickness="{TemplateBinding BorderThickness}"
                                SnapsToDevicePixels="True">
                            <Grid>
                                <Border x:Name="Shade" CornerRadius="13" Background="#1F382B" Opacity="0"/>
                                <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"
                                                  Margin="{TemplateBinding Padding}" RecognizesAccessKey="False"/>
                            </Grid>
                        </Border>
                        <ControlTemplate.Triggers>
                            <MultiTrigger>
                                <MultiTrigger.Conditions>
                                    <Condition Property="IsMouseOver" Value="True"/>
                                    <Condition Property="IsEnabled" Value="True"/>
                                </MultiTrigger.Conditions>
                                <Setter TargetName="Shade" Property="Opacity" Value="0.08"/>
                            </MultiTrigger>
                            <MultiTrigger>
                                <MultiTrigger.Conditions>
                                    <Condition Property="IsPressed" Value="True"/>
                                    <Condition Property="IsEnabled" Value="True"/>
                                </MultiTrigger.Conditions>
                                <Setter TargetName="Shade" Property="Opacity" Value="0.16"/>
                            </MultiTrigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
            <Style.Triggers>
                <Trigger Property="IsEnabled" Value="False">
                    <Setter Property="Opacity" Value="0.42"/>
                    <Setter Property="Cursor" Value="Arrow"/>
                </Trigger>
            </Style.Triggers>
        </Style>

        <Style x:Key="PrimaryButton" TargetType="Button" BasedOn="{StaticResource BaseButton}">
            <Setter Property="Height" Value="34"/>
            <Setter Property="FontSize" Value="12"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="Background" Value="#D44E7A63"/>
            <Setter Property="Foreground" Value="#FFFFFF"/>
            <Setter Property="BorderBrush" Value="#99FFFFFF"/>
            <Setter Property="Padding" Value="14,0"/>
        </Style>

        <Style x:Key="SecondaryButton" TargetType="Button" BasedOn="{StaticResource BaseButton}">
            <Setter Property="Height" Value="34"/>
            <Setter Property="FontSize" Value="12"/>
            <Setter Property="FontWeight" Value="SemiBold"/>
            <Setter Property="Background" Value="#CCF6F9F4"/>
            <Setter Property="Foreground" Value="#2F4B3B"/>
            <Setter Property="BorderBrush" Value="#B3D5E1D5"/>
            <Setter Property="Padding" Value="14,0"/>
        </Style>

        <Style x:Key="SoftTextBox" TargetType="TextBox">
            <Setter Property="Background" Value="#CCFFFFFF"/>
            <Setter Property="Foreground" Value="#24382C"/>
            <Setter Property="BorderBrush" Value="#B3D8E4D7"/>
            <Setter Property="BorderThickness" Value="1"/>
            <Setter Property="CaretBrush" Value="#4E7A63"/>
            <Setter Property="SelectionBrush" Value="#B9D5C1"/>
            <Setter Property="FocusVisualStyle" Value="{x:Null}"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="TextBox">
                        <Border x:Name="Bd" CornerRadius="14"
                                Background="{TemplateBinding Background}"
                                BorderBrush="{TemplateBinding BorderBrush}"
                                BorderThickness="{TemplateBinding BorderThickness}"
                                SnapsToDevicePixels="True">
                            <ScrollViewer x:Name="PART_ContentHost"
                                          Margin="{TemplateBinding Padding}"
                                          Focusable="False"
                                          HorizontalScrollBarVisibility="Hidden"
                                          VerticalScrollBarVisibility="{TemplateBinding VerticalScrollBarVisibility}"/>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="Bd" Property="BorderBrush" Value="#BFD2C0"/>
                            </Trigger>
                            <Trigger Property="IsKeyboardFocusWithin" Value="True">
                                <Setter TargetName="Bd" Property="BorderBrush" Value="#7FA890"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <Style x:Key="OutputTextBox" TargetType="TextBox">
            <Setter Property="Background" Value="Transparent"/>
            <Setter Property="Foreground" Value="#24382C"/>
            <Setter Property="BorderThickness" Value="0"/>
            <Setter Property="FontSize" Value="13.5"/>
            <Setter Property="SelectionBrush" Value="#B9D5C1"/>
            <Setter Property="FocusVisualStyle" Value="{x:Null}"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="TextBox">
                        <ScrollViewer x:Name="PART_ContentHost"
                                      Background="Transparent"
                                      Focusable="False"
                                      HorizontalScrollBarVisibility="Hidden"
                                      VerticalScrollBarVisibility="Hidden"/>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <Style x:Key="ToneToggleStyle" TargetType="ToggleButton">
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="FocusVisualStyle" Value="{x:Null}"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="ToggleButton">
                        <Border x:Name="Bd" CornerRadius="14" Background="#CCF2F6F0" BorderBrush="#B3DCE7DA"
                                BorderThickness="1" Padding="11,0,9,0" SnapsToDevicePixels="True">
                            <ContentPresenter VerticalAlignment="Center" HorizontalAlignment="Center"/>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="Bd" Property="Background" Value="#D9EAF2E8"/>
                                <Setter TargetName="Bd" Property="BorderBrush" Value="#CCC3D6C6"/>
                            </Trigger>
                            <Trigger Property="IsChecked" Value="True">
                                <Setter TargetName="Bd" Property="Background" Value="#D9EAF2E8"/>
                                <Setter TargetName="Bd" Property="BorderBrush" Value="#CC7FA890"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>

        <Style x:Key="ToneItemStyle" TargetType="RadioButton">
            <Setter Property="Foreground" Value="#2B3D33"/>
            <Setter Property="FontSize" Value="12"/>
            <Setter Property="Cursor" Value="Hand"/>
            <Setter Property="FocusVisualStyle" Value="{x:Null}"/>
            <Setter Property="Template">
                <Setter.Value>
                    <ControlTemplate TargetType="RadioButton">
                        <Border x:Name="Bd" CornerRadius="10" Padding="11,7" Background="Transparent" SnapsToDevicePixels="True">
                            <Grid>
                                <Grid.ColumnDefinitions>
                                    <ColumnDefinition Width="*"/>
                                    <ColumnDefinition Width="Auto"/>
                                </Grid.ColumnDefinitions>
                                <ContentPresenter Grid.Column="0" VerticalAlignment="Center"/>
                                <TextBlock x:Name="Check" Grid.Column="1" Text="&#x2713;" Foreground="#4E7A63"
                                           FontWeight="Bold" FontSize="12" Margin="12,0,0,0"
                                           VerticalAlignment="Center" Visibility="Collapsed"/>
                            </Grid>
                        </Border>
                        <ControlTemplate.Triggers>
                            <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="Bd" Property="Background" Value="#F0F5EE"/>
                            </Trigger>
                            <Trigger Property="IsChecked" Value="True">
                                <Setter TargetName="Bd" Property="Background" Value="#E8F1E9"/>
                                <Setter TargetName="Check" Property="Visibility" Value="Visible"/>
                                <Setter Property="Foreground" Value="#2F5140"/>
                            </Trigger>
                        </ControlTemplate.Triggers>
                    </ControlTemplate>
                </Setter.Value>
            </Setter>
        </Style>
    </Window.Resources>

    <Border Margin="12" CornerRadius="30" BorderBrush="#B8FFFFFF" BorderThickness="1" Padding="10,8,10,8">
        <Border.Background>
            <LinearGradientBrush StartPoint="0,0" EndPoint="1,1">
                <GradientStop Color="#D1FFFDF9" Offset="0"/>
                <GradientStop Color="#C7F4F8F1" Offset="1"/>
            </LinearGradientBrush>
        </Border.Background>
        <Border.Effect>
            <DropShadowEffect Color="#1E3126" BlurRadius="28" ShadowDepth="4" Opacity="0.22"/>
        </Border.Effect>

        <Grid>
            <Grid.RowDefinitions>
                <RowDefinition Height="Auto"/>
                <RowDefinition Height="Auto"/>
                <RowDefinition Height="Auto"/>
            </Grid.RowDefinitions>

            <!-- Compact Whisper-style control bar -->
            <Grid x:Name="DragHeader" Grid.Row="0" Background="Transparent" Cursor="SizeAll" MinHeight="38">
                <Grid.ColumnDefinitions>
                    <ColumnDefinition Width="Auto"/>
                    <ColumnDefinition Width="Auto"/>
                    <ColumnDefinition Width="*"/>
                    <ColumnDefinition Width="Auto"/>
                    <ColumnDefinition Width="Auto"/>
                </Grid.ColumnDefinitions>

                <Border Grid.Column="0" Width="32" Height="32" CornerRadius="11" VerticalAlignment="Center">
                    <Border.Background>
                        <LinearGradientBrush StartPoint="0,0" EndPoint="1,1">
                            <GradientStop Color="#7CA88D" Offset="0"/>
                            <GradientStop Color="#4E7A63" Offset="1"/>
                        </LinearGradientBrush>
                    </Border.Background>
                    <Viewbox Margin="6">
                        <Canvas Width="24" Height="24">
                            <Path Data="M20.5,3.5 C11.5,3.5 4.5,8 4.5,15 C4.5,17.2 5.4,19.2 6.8,20.5 C14.8,20.8 20.5,15 20.5,3.5 Z"
                                  Fill="#FFFFFF" Opacity="0.95"/>
                            <Path Data="M7,18.5 C9.5,13 13,9 17.5,6" Stroke="#5E8E73"
                                  StrokeThickness="1.4" StrokeStartLineCap="Round" StrokeEndLineCap="Round"/>
                        </Canvas>
                    </Viewbox>
                </Border>

                <ToggleButton x:Name="ToneToggle" Grid.Column="1" Height="34" Margin="10,0,0,0"
                              VerticalAlignment="Center" Style="{StaticResource ToneToggleStyle}">
                    <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
                        <TextBlock Text="Tone" Foreground="#7D8E82" FontSize="10.5" VerticalAlignment="Center"/>
                        <TextBlock x:Name="ToneLabel" Text="Professional" Foreground="#2F4B3B" FontWeight="SemiBold"
                                   FontSize="11.5" Margin="6,0,5,0" VerticalAlignment="Center"/>
                        <Path Data="M 0 0 L 4 4 L 8 0" Stroke="#5E7266" StrokeThickness="1.6"
                              StrokeStartLineCap="Round" StrokeEndLineCap="Round" StrokeLineJoin="Round"
                              VerticalAlignment="Center"/>
                    </StackPanel>
                </ToggleButton>

                <StackPanel x:Name="Waveform" Grid.Column="2" Orientation="Horizontal" VerticalAlignment="Center"
                            Margin="14,0,8,0" Visibility="Collapsed">
                    <Border x:Name="WaveBar1" Width="3" Height="8" CornerRadius="1.5" Background="#6E9B82" Margin="0,0,3,0" VerticalAlignment="Center"/>
                    <Border x:Name="WaveBar2" Width="3" Height="14" CornerRadius="1.5" Background="#6E9B82" Margin="0,0,3,0" VerticalAlignment="Center"/>
                    <Border x:Name="WaveBar3" Width="3" Height="10" CornerRadius="1.5" Background="#6E9B82" Margin="0,0,3,0" VerticalAlignment="Center"/>
                    <Border x:Name="WaveBar4" Width="3" Height="18" CornerRadius="1.5" Background="#6E9B82" Margin="0,0,3,0" VerticalAlignment="Center"/>
                    <Border x:Name="WaveBar5" Width="3" Height="7" CornerRadius="1.5" Background="#6E9B82" VerticalAlignment="Center"/>
                </StackPanel>

                <Button x:Name="RewriteBtn" Grid.Column="3" Content="Rewrite" Width="88" Height="34" Margin="0,0,6,0"
                        VerticalAlignment="Center" Style="{StaticResource PrimaryButton}" IsEnabled="False"
                        ToolTip="Rewrite selected text"/>

                <Button x:Name="CloseBtn" Grid.Column="4" Content="&#x2715;" Width="28" Height="28"
                        Margin="0,0,0,0" VerticalAlignment="Center" Style="{StaticResource BaseButton}"
                        Background="Transparent" BorderBrush="Transparent" Foreground="#819186"
                        FontSize="10.5" Padding="0" ToolTip="Close (Esc)"/>
            </Grid>

            <!-- Fallback input (shown only when no selection is available) -->
            <Grid x:Name="InputPanel" Grid.Row="1" Margin="0,10,0,0" Visibility="Collapsed">
                <TextBox x:Name="InputBox" Style="{StaticResource SoftTextBox}"
                         TextWrapping="Wrap" AcceptsReturn="False"
                         VerticalScrollBarVisibility="Hidden"
                         Height="64" FontSize="12.5" Padding="12,9"/>
                <TextBlock x:Name="InputHint" Text="No text selected. Type or paste a message here."
                           Foreground="#95A599" FontSize="12" TextWrapping="Wrap"
                           Margin="13,10,13,0" IsHitTestVisible="False" VerticalAlignment="Top">
                    <TextBlock.Style>
                        <Style TargetType="TextBlock">
                            <Setter Property="Visibility" Value="Collapsed"/>
                            <Style.Triggers>
                                <DataTrigger Binding="{Binding Text, ElementName=InputBox}" Value="">
                                    <Setter Property="Visibility" Value="Visible"/>
                                </DataTrigger>
                            </Style.Triggers>
                        </Style>
                    </TextBlock.Style>
                </TextBlock>
            </Grid>

            <!-- Result card (shown for professional -> simple results, errors, or fallback results) -->
            <Border x:Name="ResultCard" Grid.Row="2" Visibility="Collapsed" Margin="0,10,0,0" CornerRadius="18"
                    Background="#B8F3F8F2" BorderBrush="#CCFFFFFF" BorderThickness="1" Padding="14,12,14,12"
                    Cursor="Hand" ToolTip="Click to copy">
                <Grid>
                    <Grid.RowDefinitions>
                        <RowDefinition Height="Auto"/>
                        <RowDefinition Height="Auto"/>
                        <RowDefinition Height="Auto"/>
                    </Grid.RowDefinitions>
                    <TextBlock x:Name="ResultTag" Grid.Row="0" Text="AUTO" Foreground="#5C7A67"
                               FontSize="9.5" FontWeight="SemiBold" Margin="0,0,0,5"
                               Visibility="Collapsed"/>
                    <TextBox x:Name="OutputBox" Grid.Row="1" Style="{StaticResource OutputTextBox}" IsReadOnly="True"
                             IsHitTestVisible="False" TextWrapping="Wrap" VerticalScrollBarVisibility="Hidden"
                             Foreground="#24382C"
                             Text="Select text in any app, then press Ctrl+N."/>
                    <TextBlock x:Name="ResultHint" Grid.Row="2" Foreground="#829287" FontSize="10.5"
                               Margin="0,8,0,0" TextWrapping="Wrap"/>
                </Grid>
            </Border>

            <!-- Hidden compatibility elements kept for the existing logic -->
            <Grid Visibility="Collapsed">
                <Border x:Name="InPlacePanel"><TextBlock x:Name="InPlaceHint"/></Border>
                <TextBlock x:Name="StatusText"/>
                <Button x:Name="CopyBtn"/>
                <Button x:Name="ReplaceBtn"/>
            </Grid>

            <!-- Tone dropdown -->
            <Popup x:Name="TonePopup" Placement="Bottom" StaysOpen="False" AllowsTransparency="True"
                   PopupAnimation="Fade" HorizontalOffset="-12" VerticalOffset="6">
                <Border Margin="8" Background="#F2FFFDF9" BorderBrush="#CCD9E5DA" BorderThickness="1"
                        CornerRadius="16" Padding="5" MinWidth="156">
                    <Border.Effect>
                        <DropShadowEffect Color="#22332A" BlurRadius="18" ShadowDepth="4" Opacity="0.18"/>
                    </Border.Effect>
                    <StackPanel>
                        <RadioButton x:Name="ToneProfessional" Content="Professional" GroupName="ToneGroup" IsChecked="True" Style="{StaticResource ToneItemStyle}"/>
                        <RadioButton x:Name="ToneFriendly" Content="Friendly" GroupName="ToneGroup" Style="{StaticResource ToneItemStyle}"/>
                        <RadioButton x:Name="ToneDiplomatic" Content="Diplomatic" GroupName="ToneGroup" Style="{StaticResource ToneItemStyle}"/>
                        <RadioButton x:Name="ToneFirm" Content="Firm" GroupName="ToneGroup" Style="{StaticResource ToneItemStyle}"/>
                        <RadioButton x:Name="ToneDirect" Content="Direct" GroupName="ToneGroup" Style="{StaticResource ToneItemStyle}"/>
                        <RadioButton x:Name="ToneConcise" Content="Concise" GroupName="ToneGroup" Style="{StaticResource ToneItemStyle}"/>
                    </StackPanel>
                </Border>
            </Popup>
        </Grid>
    </Border>
</Window>
"@

$reader = New-Object System.Xml.XmlNodeReader $xaml
$window = [Windows.Markup.XamlReader]::Load($reader)

$dragHeader = $window.FindName("DragHeader")
$toneToggle = $window.FindName("ToneToggle")
$toneLabel = $window.FindName("ToneLabel")
$tonePopup = $window.FindName("TonePopup")
$closeBtn = $window.FindName("CloseBtn")
$inputPanel = $window.FindName("InputPanel")
$inputBox = $window.FindName("InputBox")
$inPlacePanel = $window.FindName("InPlacePanel")
$inPlaceHint = $window.FindName("InPlaceHint")
$resultCard = $window.FindName("ResultCard")
$resultTag = $window.FindName("ResultTag")
$outputBox = $window.FindName("OutputBox")
$resultHint = $window.FindName("ResultHint")
$statusText = $window.FindName("StatusText")
$rewriteBtn = $window.FindName("RewriteBtn")
$copyBtn = $window.FindName("CopyBtn")
$replaceBtn = $window.FindName("ReplaceBtn")
$waveform = $window.FindName("Waveform")
$script:WaveBars = @(
    $window.FindName("WaveBar1"),
    $window.FindName("WaveBar2"),
    $window.FindName("WaveBar3"),
    $window.FindName("WaveBar4"),
    $window.FindName("WaveBar5")
)

$toneRadios = @(
    $window.FindName("ToneProfessional"),
    $window.FindName("ToneFriendly"),
    $window.FindName("ToneDiplomatic"),
    $window.FindName("ToneFirm"),
    $window.FindName("ToneDirect"),
    $window.FindName("ToneConcise")
)
$tonePopup.PlacementTarget = $toneToggle

# Palette brushes
$brushConverter = New-Object System.Windows.Media.BrushConverter
function New-ColorBrush([string]$Hex) {
    return $brushConverter.ConvertFromString($Hex)
}

$script:InkBrush = New-ColorBrush "#24382C"
$script:MutedBrush = New-ColorBrush "#5E6F65"
$script:ErrorBrush = New-ColorBrush "#9E4433"
$script:IdleBg = New-ColorBrush "#B3F4F6F1"
$script:IdleBorder = New-ColorBrush "#B3DCE7DA"
$script:ResultBg = New-ColorBrush "#B8EDF4EC"
$script:ResultBorder = New-ColorBrush "#CCD0DFD1"
$script:ErrorBg = New-ColorBrush "#B8FBF0ED"
$script:ErrorBorder = New-ColorBrush "#CCEAD5CD"

$script:TargetHwnd = [IntPtr]::Zero
$script:SelectedText = ""
$script:InPlaceMode = $false
$script:IsReplacing = $false
$script:IsReverting = $false
$script:PreviewActive = $false
$script:PreviewUndoCount = 0
$script:ResultPopupMode = $false
$script:InterceptPending = $false
$script:SkipReplay = $false
$script:SuppressHotkeyUntil = [DateTime]::MinValue
$script:LastRewritten = ""
$script:IsLoading = $false
$script:HasResult = $false
$script:ActiveWebClient = $null
$script:Tone = "Professional"
$script:RequestMode = "manual"
$script:Dispatcher = $window.Dispatcher

# Subtle waveform indicator shown while a rewrite is in flight (Whisper Flow style).
$script:WavePhase = 0.0
$waveTimer = New-Object System.Windows.Threading.DispatcherTimer
$waveTimer.Interval = [TimeSpan]::FromMilliseconds(80)
$waveTimer.Add_Tick({
    $script:WavePhase += 0.55
    $base = @(8, 14, 10, 18, 7)
    for ($i = 0; $i -lt $script:WaveBars.Count; $i++) {
        $h = $base[$i] + [Math]::Round(4 * [Math]::Sin($script:WavePhase + $i * 0.9))
        if ($h -lt 4) { $h = 4 }
        $script:WaveBars[$i].Height = $h
    }
})
function Start-Waveform {
    if ($null -eq $waveform) { return }
    $waveform.Visibility = "Visible"
    if (-not $waveTimer.IsEnabled) { $waveTimer.Start() }
}
function Stop-Waveform {
    $waveTimer.Stop()
    if ($null -ne $waveform) { $waveform.Visibility = "Collapsed" }
}

# Tone dropdown behaviour
function Update-TonePopupPosition {
    $tonePopup.HorizontalOffset = -12
    $tonePopup.VerticalOffset = 6
}

$toneToggle.Add_Checked({
    Update-TonePopupPosition
    $tonePopup.IsOpen = $true
})
$toneToggle.Add_Unchecked({
    $tonePopup.IsOpen = $false
})
$tonePopup.Add_Closed({
    $toneToggle.IsChecked = $false
})

foreach ($rb in $toneRadios) {
    $rb.Add_Checked({
        param($sender, $e)
        if (-not $sender.IsChecked) { return }
        $script:Tone = [string]$sender.Content
        $toneLabel.Text = $script:Tone
        $tonePopup.IsOpen = $false
        $toneToggle.IsChecked = $false
        if (-not $script:IsLoading) {
            if (($script:PreviewActive -or $script:ResultPopupMode) -and -not [string]::IsNullOrWhiteSpace($script:SelectedText)) {
                # Re-run from the original text with the new tone.
                Start-RewriteRequest $script:SelectedText "direct"
            } elseif (-not $script:InPlaceMode -and $script:HasResult -and -not [string]::IsNullOrWhiteSpace($inputBox.Text)) {
                # In manual mode, keep an existing preview in sync with the new tone.
                Start-RewriteRequest $inputBox.Text.Trim() "manual"
            }
        }
    })
}

# Visual state helpers
function Set-ResultState([string]$State) {
    switch ($State) {
        "error" {
            $resultCard.Background = $script:ErrorBg
            $resultCard.BorderBrush = $script:ErrorBorder
        }
        "result" {
            $resultCard.Background = $script:ResultBg
            $resultCard.BorderBrush = $script:ResultBorder
        }
        default {
            $resultCard.Background = $script:IdleBg
            $resultCard.BorderBrush = $script:IdleBorder
        }
    }
}

function Set-InPlaceMessage([string]$Message, [string]$State = "idle") {
    $inPlaceHint.Text = $Message
    if ($State -eq "error") {
        $inPlacePanel.Background = $script:ErrorBg
        $inPlacePanel.BorderBrush = $script:ErrorBorder
        $inPlaceHint.Foreground = $script:ErrorBrush
    } else {
        $inPlacePanel.Background = $script:IdleBg
        $inPlacePanel.BorderBrush = $script:IdleBorder
        $inPlaceHint.Foreground = $script:MutedBrush
    }
}

function Set-OutputHint([string]$Message) {
    $resultTag.Visibility = "Collapsed"
    $outputBox.Foreground = $script:MutedBrush
    $outputBox.Text = $Message
    $resultHint.Text = ""
    $resultCard.Cursor = [System.Windows.Input.Cursors]::Arrow
    $resultCard.ToolTip = $null
    Set-ResultState "idle"
}

function Get-ResultHintText {
    if (-not $script:HasResult -or [string]::IsNullOrEmpty($script:LastRewritten)) { return "" }
    $targetAlive = ($script:TargetHwnd -ne [IntPtr]::Zero) -and [EmpathyWin32]::IsWindow($script:TargetHwnd)
    if ($targetAlive) { return "Click to copy  " + [char]0x00B7 + "  Enter to replace" }
    return "Click to copy"
}

function Update-ActionButtons {
    if ($script:IsLoading) { return }
    $hasText = $false
    if ($script:InPlaceMode) {
        $hasText = -not [string]::IsNullOrWhiteSpace($script:SelectedText)
    } else {
        $hasText = -not [string]::IsNullOrWhiteSpace($inputBox.Text)
    }
    $rewriteBtn.IsEnabled = $hasText

    if ($script:InPlaceMode -and -not $script:ResultPopupMode) {
        $copyBtn.IsEnabled = $false
        $replaceBtn.IsEnabled = $false
    } else {
        $copyBtn.IsEnabled = $script:HasResult
        $targetAlive = ($script:TargetHwnd -ne [IntPtr]::Zero) -and [EmpathyWin32]::IsWindow($script:TargetHwnd)
        $replaceBtn.IsEnabled = ($script:HasResult -and $targetAlive)
    }
}

function Set-OutputError([string]$Message) {
    $script:LastRewritten = ""
    $script:HasResult = $false
    $resultTag.Visibility = "Collapsed"
    $outputBox.Foreground = $script:ErrorBrush
    $outputBox.Text = $Message
    $resultHint.Text = "Press Rewrite to try again."
    $resultCard.Cursor = [System.Windows.Input.Cursors]::Arrow
    $resultCard.ToolTip = $null
    Set-ResultState "error"
    Update-ActionButtons
}

function Set-ResultTag([string]$Mode) {
    if ($Mode -eq "corporate_to_human") {
        $resultTag.Text = "PROFESSIONAL " + [char]0x2192 + " SIMPLE"
    } else {
        $resultTag.Text = "ANYTHING " + [char]0x2192 + " PROFESSIONAL"
    }
    $resultTag.Visibility = "Visible"
}

function Set-DirectMode([string]$OriginalText) {
    $script:InPlaceMode = $true
    $script:HasResult = $false
    $script:LastRewritten = ""
    $script:SelectedText = $OriginalText
    $script:RequestMode = "direct"
    $script:PreviewActive = $false
    $script:PreviewUndoCount = 0
    $script:ResultPopupMode = $false
    [InputWatcher]::SetEnabled($false)
    $tonePopup.IsOpen = $false
    $toneToggle.IsChecked = $false
    Stop-Waveform
    $inputPanel.Visibility = "Collapsed"
    $resultCard.Visibility = "Collapsed"
    $inPlacePanel.Visibility = "Collapsed"
    $copyBtn.Visibility = "Collapsed"
    $replaceBtn.Visibility = "Collapsed"
    $rewriteBtn.Visibility = "Visible"
    $rewriteBtn.Style = $window.FindResource("PrimaryButton")
    $copyTimer.Stop()
    $copyBtn.Content = "Copy"
    $resultTag.Visibility = "Collapsed"
    $resultHint.Text = ""
    if ($inputBox.Text -ne "") { $inputBox.Text = "" }
    Set-InPlaceMessage "Translating selected text..."
    Update-ActionButtons
}

function Set-FallbackMode([string]$OriginalText, [string]$HintMessage) {
    $script:InPlaceMode = $false
    $script:HasResult = $false
    $script:LastRewritten = ""
    $script:SelectedText = $OriginalText
    $script:RequestMode = "manual"
    $script:ResultPopupMode = $false
    Stop-Waveform
    $inputPanel.Visibility = "Visible"
    $resultCard.Visibility = "Visible"
    $inPlacePanel.Visibility = "Collapsed"
    $copyBtn.Visibility = "Collapsed"
    $replaceBtn.Visibility = "Collapsed"
    $rewriteBtn.Visibility = "Visible"
    $rewriteBtn.Style = $window.FindResource("PrimaryButton")
    $copyTimer.Stop()
    $copyBtn.Content = "Copy"
    $resultTag.Visibility = "Collapsed"
    $resultHint.Text = ""
    if ($inputBox.Text -ne $OriginalText) { $inputBox.Text = $OriginalText }
    Set-OutputHint $HintMessage
    Update-ActionButtons
}

function Show-FallbackResult([string]$ResultText, [string]$Mode, [string]$Status) {
    $script:LastRewritten = $ResultText
    $script:HasResult = $true
    Set-ResultTag $Mode
    $outputBox.Foreground = $script:InkBrush
    $outputBox.Text = $ResultText
    $resultCard.Cursor = [System.Windows.Input.Cursors]::Hand
    $resultCard.ToolTip = "Click to copy"
    Set-ResultState "result"
    Update-ActionButtons
    $resultHint.Text = Get-ResultHintText
    $statusText.Text = $Status
}

function Show-DirectError([string]$Message) {
    if (-not $script:PreviewActive) { $script:ResultPopupMode = $true }
    $inputPanel.Visibility = "Collapsed"
    $inPlacePanel.Visibility = "Collapsed"
    $resultCard.Visibility = "Visible"
    $script:LastRewritten = ""
    $script:HasResult = $false
    Set-OutputError $Message
    $statusText.Text = "Could not rewrite"
    if (-not $script:PreviewActive) { Show-TopCenter }
}

function Show-ResultPopup([string]$ResultText, [string]$Mode) {
    # Used when the AI decides the selected text is professional -> simple:
    # keep the original selection untouched and show the translation here instead.
    if ($script:PreviewActive -or $script:PreviewUndoCount -gt 0) {
        Invoke-RevertPreview
    }
    $script:InPlaceMode = $true
    $script:RequestMode = "direct"
    $script:PreviewActive = $false
    $script:PreviewUndoCount = 0
    $script:ResultPopupMode = $true
    Stop-Waveform
    [InputWatcher]::SetEnabled($false)
    $tonePopup.IsOpen = $false
    $toneToggle.IsChecked = $false
    $inputPanel.Visibility = "Collapsed"
    $inPlacePanel.Visibility = "Collapsed"
    $resultCard.Visibility = "Visible"
    $copyBtn.Visibility = "Collapsed"
    $replaceBtn.Visibility = "Collapsed"
    $rewriteBtn.Visibility = "Visible"
    $rewriteBtn.Style = $window.FindResource("PrimaryButton")
    Show-FallbackResult $ResultText $Mode "Ready"
    Show-TopCenter
}

$dragHeader.Add_MouseLeftButtonDown({
    if ($window.WindowState -eq [System.Windows.WindowState]::Normal) {
        try { $window.DragMove() } catch {}
    }
})

$closeBtn.Add_Click({
    $tonePopup.IsOpen = $false
    if ($script:PreviewActive -or $script:PreviewUndoCount -gt 0) {
        Invoke-RevertPreview
    } else {
        Stop-ActiveRequest
        $script:ResultPopupMode = $false
        $window.Hide()
    }
})

$copyTimer = New-Object System.Windows.Threading.DispatcherTimer
$copyTimer.Interval = [TimeSpan]::FromMilliseconds(1300)
$copyTimer.Add_Tick({
    $copyTimer.Stop()
    $copyBtn.Content = "Copy"
    if ($null -ne $resultHint) { $resultHint.Text = Get-ResultHintText }
})

# Editing the input invalidates any previous result so a stale rewrite cannot be pasted by mistake.
$inputBox.Add_TextChanged({
    if (-not $script:IsLoading) {
        if ($script:HasResult) {
            $script:HasResult = $false
            $script:LastRewritten = ""
            $copyTimer.Stop()
            $copyBtn.Content = "Copy"
            Set-OutputHint "Message updated. Press Enter or click Rewrite."
            $statusText.Text = "Ready"
        }
    }
    Update-ActionButtons
})

function Stop-ActiveRequest {
    if ($script:ActiveWebClient) {
        $client = $script:ActiveWebClient
        $script:ActiveWebClient = $null
        try { $client.CancelAsync() } catch {}
    }
    $script:IsLoading = $false
    Stop-Waveform
    $inputBox.IsReadOnly = $false
    $toneToggle.IsEnabled = $true
}

function Apply-PreviewResult([string]$ResultText) {
    if ([string]::IsNullOrEmpty($ResultText)) { throw "The AI returned an empty message." }
    # Normalize line endings so the selection length matches caret steps in the target editor.
    $ResultText = (($ResultText -replace "`r`n", "`n") -replace "`r", "`n").Trim()
    if ([string]::IsNullOrEmpty($ResultText)) { throw "The AI returned an empty message." }
    $target = $script:TargetHwnd
    $targetAlive = ($target -ne [IntPtr]::Zero) -and [EmpathyWin32]::IsWindow($target) -and [EmpathyWin32]::IsWindowVisible($target)
    if (-not $targetAlive) { throw "The original window is no longer available." }

    $script:IsReplacing = $true
    $hidden = $false
    $prev = $null
    $clipChanged = $false
    try {
        $prev = Get-ClipboardTextSafe
        $clipChanged = Set-ClipboardTextSafe $ResultText
        if (-not $clipChanged) { throw "Could not access the clipboard." }
        $tonePopup.IsOpen = $false
        $toneToggle.IsChecked = $false
        if ($window.IsVisible) { $hidden = $true; $window.Hide() }
        $fgOk = [EmpathyWin32]::ForceForeground($target)
        if (-not $fgOk -or [EmpathyWin32]::GetForegroundWindow() -ne $target) {
            throw "Could not focus the original window."
        }
        Start-Sleep -Milliseconds 120
        [EmpathyWin32]::SendCtrlV()
        Start-Sleep -Milliseconds 200
        # Keep the inserted preview selected, like looking through glasses while selected.
        [EmpathyWin32]::SendShiftLeft($ResultText.Length)
        Start-Sleep -Milliseconds 85
    } catch {
        if ($hidden) { Show-TopCenter }
        throw
    } finally {
        if ($clipChanged) {
            if ($null -ne $prev) { $null = Set-ClipboardTextSafe $prev }
            else { $null = Set-ClipboardTextSafe "" }
        }
        $script:IsReplacing = $false
    }

    $script:ResultPopupMode = $false
    Stop-Waveform
    $inputPanel.Visibility = "Collapsed"
    $resultCard.Visibility = "Collapsed"
    $inPlacePanel.Visibility = "Collapsed"
    $copyBtn.Visibility = "Collapsed"
    $replaceBtn.Visibility = "Collapsed"
    $resultHint.Text = ""
    $script:PreviewActive = $true
    $script:PreviewUndoCount = $script:PreviewUndoCount + 1
    [InputWatcher]::SetEnabled($true)
    Set-InPlaceMessage "Previewing in place. Click away, unselect, or press a key to restore the original."
    $statusText.Text = "Preview active"
    $script:IsLoading = $false
    $toneToggle.IsEnabled = $true
    Update-ActionButtons
    Show-TopCenter
    [EmpathyWin32]::ForceForeground($target) | Out-Null
}

function Invoke-RevertPreview {
    Stop-ActiveRequest
    if (-not $script:PreviewActive -and $script:PreviewUndoCount -le 0) {
        if (-not $script:InterceptPending) { [InputWatcher]::SetEnabled($false) }
        return
    }
    $count = $script:PreviewUndoCount
    $script:PreviewActive = $false
    $script:PreviewUndoCount = 0
    $script:IsReverting = $true
    if (-not $script:InterceptPending) { [InputWatcher]::SetEnabled($false) }
    $tonePopup.IsOpen = $false
    $window.Hide()
    if ($count -gt 0 -and $script:TargetHwnd -ne [IntPtr]::Zero -and [EmpathyWin32]::IsWindow($script:TargetHwnd)) {
        [EmpathyWin32]::ForceForeground($script:TargetHwnd) | Out-Null
        Start-Sleep -Milliseconds 70
        for ($i = 0; $i -lt $count; $i++) {
            [EmpathyWin32]::SendCtrlZ()
            Start-Sleep -Milliseconds 120
        }
        Start-Sleep -Milliseconds 90
    }
    $script:IsReverting = $false
    if (-not $script:InterceptPending) {
        [InputWatcher]::SetEnabled($false)
    }
}

function Complete-Intercept {
    if (-not $script:InterceptPending) { return }
    $skipReplay = $script:SkipReplay
    $script:SkipReplay = $false
    if ($script:PreviewActive -or $script:PreviewUndoCount -gt 0) {
        Invoke-RevertPreview
    }
    $script:InterceptPending = $false
    if ($skipReplay) {
        [InputWatcher]::ClearPending()
    } else {
        Start-Sleep -Milliseconds 30
        [InputWatcher]::ReplayPending()
    }
    [InputWatcher]::SetEnabled($false)
    $script:IsReverting = $false
}

function Start-RewriteRequest([string]$Text, [string]$RequestMode) {
    if ($script:IsLoading) { return }
    if ([string]::IsNullOrEmpty($Text)) {
        $trimmed = ""
    } else {
        $trimmed = $Text.Trim()
    }
    if ([string]::IsNullOrEmpty($trimmed)) {
        if ($RequestMode -eq "direct") {
            Show-DirectError "Select some text first."
            $statusText.Text = "Nothing to rewrite"
            Update-ActionButtons
        } else {
            $resultCard.Visibility = "Visible"
            Set-OutputError "Select or type a message first."
            $statusText.Text = "Nothing to rewrite"
        }
        return
    }

    $tone = $script:Tone
    $script:RequestMode = $RequestMode
    $script:IsLoading = $true
    $script:HasResult = $false
    $script:LastRewritten = ""
    $copyTimer.Stop()
    $copyBtn.Content = "Copy"

    $rewriteBtn.IsEnabled = $false
    $copyBtn.IsEnabled = $false
    $replaceBtn.IsEnabled = $false
    $toneToggle.IsEnabled = $false
    $statusText.Text = "Rewriting..."
    Start-Waveform

    if ($RequestMode -eq "direct") {
        if ($script:ResultPopupMode) {
            $resultCard.Visibility = "Visible"
            $resultTag.Visibility = "Collapsed"
            $outputBox.Foreground = $script:MutedBrush
            $outputBox.Text = "Finding the right words..."
            $resultHint.Text = ""
            Set-ResultState "idle"
        } else {
            $resultCard.Visibility = "Collapsed"
            $inputPanel.Visibility = "Collapsed"
        }
    } else {
        $inputBox.IsReadOnly = $true
        $resultCard.Visibility = "Visible"
        $resultTag.Visibility = "Collapsed"
        $outputBox.Foreground = $script:MutedBrush
        $outputBox.Text = "Finding the right words..."
        $resultHint.Text = ""
        Set-ResultState "idle"
    }

    $payload = @{
        text = $trimmed
        mode = "auto"
        tone = $tone
    } | ConvertTo-Json -Compress

    $webClient = New-Object System.Net.WebClient
    $webClient.Encoding = [System.Text.Encoding]::UTF8
    $webClient.Headers.Add("Content-Type", "application/json")
    $script:ActiveWebClient = $webClient

    $webClient.Add_UploadStringCompleted({
        param($sender, $ev)
        try {
        if (-not [object]::ReferenceEquals($sender, $script:ActiveWebClient)) {
            $sender.Dispose()
            return
        }
        $script:ActiveWebClient = $null
        $script:IsLoading = $false
        Stop-Waveform
        $requestMode = $script:RequestMode
        $inputBox.IsReadOnly = $false
        $toneToggle.IsEnabled = $true

        if ($ev.Error) {
            $errMsg = $ev.Error.Message
            if ($ev.Error -is [System.Net.WebException] -and $ev.Error.Response) {
                try {
                    $sr = New-Object System.IO.StreamReader($ev.Error.Response.GetResponseStream())
                    $errBody = $sr.ReadToEnd()
                    $sr.Dispose()
                    $errJson = $errBody | ConvertFrom-Json
                    if ($errJson.error) { $errMsg = [string]$errJson.error }
                } catch {}
            }
            $clean = ($errMsg -replace "\s+", " ").Trim()
            if ($clean.Length -gt 300) { $clean = $clean.Substring(0, 297) + "..." }
            if ($requestMode -eq "direct") {
                Show-DirectError $clean
            } else {
                Set-OutputError $clean
                $statusText.Text = "Could not rewrite"
            }
        } else {
            try {
                $json = $ev.Result | ConvertFrom-Json
                $resultText = ([string]$json.rewritten_message).Trim()
                if ([string]::IsNullOrEmpty($resultText)) { throw "The AI returned an empty message." }
                $resolvedMode = [string]$json.mode

                if ($requestMode -eq "direct") {
                    if ($resolvedMode -eq "corporate_to_human") {
                        Show-ResultPopup $resultText $resolvedMode
                    } else {
                        try {
                            Apply-PreviewResult $resultText
                        } catch {
                            $msg = $_.Exception.Message
                            if ($script:PreviewActive) {
                                Show-DirectError $msg
                                $statusText.Text = "Could not update preview"
                            } else {
                                # Target window is gone: fall back to showing the original text and the rewrite.
                                $originalText = $script:SelectedText
                                Set-FallbackMode $originalText "The original window is no longer available. Your original text is shown here."
                                Show-FallbackResult $resultText $resolvedMode "Original window closed"
                            }
                        }
                    }
                } else {
                    Show-FallbackResult $resultText $resolvedMode "Ready"
                    $statusText.Text = "Ready"
                }
            } catch {
                if ($requestMode -eq "direct") {
                    Show-DirectError $_.Exception.Message
                } else {
                    Set-OutputError ($_.Exception.Message)
                    $statusText.Text = "Could not rewrite"
                }
            }
        }
        Update-ActionButtons
        $sender.Dispose()
        } catch {
            [Console]::Error.WriteLine("[Empathy Compiler] Request error: " + $_.Exception.ToString() + "`n" + $_.ScriptStackTrace)
        }
    })

    $webClient.UploadStringAsync([Uri]$ApiUrl, "POST", $payload)
}

function Invoke-Replace {
    if ([string]::IsNullOrEmpty($script:LastRewritten)) { return }
    if ($script:TargetHwnd -eq [IntPtr]::Zero -or -not [EmpathyWin32]::IsWindow($script:TargetHwnd)) { return }
    $script:IsReplacing = $true
    try {
        $prev = Get-ClipboardTextSafe
        $null = Set-ClipboardTextSafe $script:LastRewritten
        $tonePopup.IsOpen = $false
        $script:ResultPopupMode = $false
        $window.Hide()
        [EmpathyWin32]::ForceForeground($script:TargetHwnd) | Out-Null
        Start-Sleep -Milliseconds 90
        [EmpathyWin32]::SendCtrlV()
        Start-Sleep -Milliseconds 170
        if ($null -ne $prev) {
            $null = Set-ClipboardTextSafe $prev
        }
    } finally {
        $script:IsReplacing = $false
    }
}

$rewriteBtn.Add_Click({
    if ($script:InPlaceMode) {
        Start-RewriteRequest $script:SelectedText "direct"
    } else {
        Start-RewriteRequest $inputBox.Text "manual"
    }
})

$copyBtn.Add_Click({
    if (-not [string]::IsNullOrEmpty($script:LastRewritten)) {
        $null = Set-ClipboardTextSafe $script:LastRewritten
        $copyBtn.Content = "Copied"
        $copyTimer.Stop()
        $copyTimer.Start()
        $statusText.Text = "Copied to clipboard"
    }
})

# The result card is click-to-copy; Enter replaces the selected text.
$resultCard.Add_MouseLeftButtonUp({
    if ([string]::IsNullOrEmpty($script:LastRewritten)) { return }
    $null = Set-ClipboardTextSafe $script:LastRewritten
    $copyBtn.Content = "Copied"
    $resultHint.Text = "Copied to clipboard"
    $copyTimer.Stop()
    $copyTimer.Start()
    $statusText.Text = "Copied to clipboard"
})

$replaceBtn.Add_Click({ Invoke-Replace })

# PreviewKeyDown intercepts Enter before a focused button can hijack it.
$window.Add_PreviewKeyDown({
    param($s, $e)
    if ($e.Key -eq [System.Windows.Input.Key]::Escape) {
        $tonePopup.IsOpen = $false
        if ($script:PreviewActive -or $script:PreviewUndoCount -gt 0) {
            Invoke-RevertPreview
        } else {
            Stop-ActiveRequest
            $script:ResultPopupMode = $false
            $window.Hide()
        }
        $e.Handled = $true
    } elseif ($e.Key -eq [System.Windows.Input.Key]::Enter) {
        if ($script:InPlaceMode) {
            if ($script:ResultPopupMode -and $script:HasResult -and -not [string]::IsNullOrEmpty($script:LastRewritten)) {
                Invoke-Replace
                $e.Handled = $true
            } elseif ($rewriteBtn.IsKeyboardFocused -and -not $script:IsLoading -and -not [string]::IsNullOrWhiteSpace($script:SelectedText)) {
                Start-RewriteRequest $script:SelectedText "direct"
                $e.Handled = $true
            }
        } elseif ($script:HasResult -and -not [string]::IsNullOrEmpty($script:LastRewritten)) {
            Invoke-Replace
            $e.Handled = $true
        } elseif ($inputBox.IsKeyboardFocused -and -not $script:IsLoading -and -not [string]::IsNullOrWhiteSpace($inputBox.Text)) {
            Start-RewriteRequest $inputBox.Text "manual"
            $e.Handled = $true
        }
    }
})

function Show-TopCenter {
    # Pick the screen the mouse cursor is on so the popup appears on the user's active display.
    $pt = New-Object EmpathyWin32+POINT
    [EmpathyWin32]::GetCursorPos([ref]$pt) | Out-Null
    $screen = [System.Windows.Forms.Screen]::FromPoint((New-Object System.Drawing.Point($pt.X, $pt.Y)))
    $work = $screen.WorkingArea

    $g = [System.Drawing.Graphics]::FromHwnd([IntPtr]::Zero)
    $dpiX = $g.DpiX / 96.0
    $dpiY = $g.DpiY / 96.0
    $g.Dispose()
    $src = [System.Windows.PresentationSource]::FromVisual($window)
    if ($src -and $src.CompositionTarget) {
        $dpiX = $src.CompositionTarget.TransformToDevice.M11
        $dpiY = $src.CompositionTarget.TransformToDevice.M22
    }

    $wPx = [int]($window.Width * $dpiX)
    $xPx = [int]($work.Left + ($work.Width - $wPx) / 2)
    $yPx = [int]($work.Top + 6 * $dpiY)

    $window.Left = $xPx / $dpiX
    $window.Top = $yPx / $dpiY
    $window.Show()
    $window.Topmost = $false
    $window.Topmost = $true
    $window.Activate() | Out-Null
    $popupHwnd = (New-Object System.Windows.Interop.WindowInteropHelper($window)).Handle
    if ($popupHwnd -ne [IntPtr]::Zero) {
        [EmpathyWin32]::SetForegroundWindow($popupHwnd) | Out-Null
    }
}

function On-HotkeyTriggered {
    if ($script:IsReverting) { return }
    if ([DateTime]::UtcNow -lt $script:SuppressHotkeyUntil) { return }
    if ($script:PreviewActive) {
        # Ctrl+N while previewing toggles the glasses off and restores the original.
        if (-not $script:InterceptPending) { Invoke-RevertPreview }
        return
    }
    if ($script:ResultPopupMode -and $window.IsVisible) {
        # Ctrl+N while the translated result popup is open dismisses it.
        Stop-ActiveRequest
        $tonePopup.IsOpen = $false
        $toneToggle.IsChecked = $false
        $script:ResultPopupMode = $false
        $window.Hide()
        return
    }
    $script:TargetHwnd = [EmpathyWin32]::GetForegroundWindow()

    # Drop any in-flight request from a previous popup so its result cannot overwrite this one.
    Stop-ActiveRequest
    $script:IsReplacing = $false
    $tonePopup.IsOpen = $false
    $toneToggle.IsChecked = $false

    $prevClip = Get-ClipboardTextSafe
    $null = Set-ClipboardTextSafe ""
    [EmpathyWin32]::SendCtrlC()

    $captured = ""
    for ($i = 0; $i -lt 8; $i++) {
        Start-Sleep -Milliseconds 22
        $candidate = Get-ClipboardTextSafe
        if (-not [string]::IsNullOrEmpty($candidate)) {
            $captured = $candidate
            break
        }
    }

    if ($null -ne $prevClip) {
        $null = Set-ClipboardTextSafe $prevClip
    } else {
        $null = Set-ClipboardTextSafe ""
    }

    $targetAlive = ($script:TargetHwnd -ne [IntPtr]::Zero) -and [EmpathyWin32]::IsWindow($script:TargetHwnd) -and [EmpathyWin32]::IsWindowVisible($script:TargetHwnd)

    if (-not [string]::IsNullOrWhiteSpace($captured) -and $targetAlive) {
        # Glasses preview: the selected text is translated in place right away.
        # It stays selected while previewed and reverts as soon as the user unselects/clicks/keys.
        Set-DirectMode $captured
        Show-TopCenter
        # Give focus back to the document so the preview lands in place, not in the popup.
        [EmpathyWin32]::ForceForeground($script:TargetHwnd) | Out-Null
        Start-RewriteRequest $captured "direct"
    } else {
        # Fallback mode: no selection (or no usable target) -> manual input is shown.
        if ([string]::IsNullOrWhiteSpace($captured)) {
            Set-FallbackMode "" "No text selected. Type or paste a message here."
            $statusText.Text = "No selection captured"
        } else {
            Set-FallbackMode $captured "Original text shown here. Press Rewrite to transform it."
            $statusText.Text = "No target window - manual mode"
        }
        Show-TopCenter
    }
}

# Tray icon so user knows it is running and can Quit cleanly
$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
$notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
$notifyIcon.Text = "Empathy Compiler (Ctrl+N)"
$notifyIcon.Visible = $true

$trayMenu = New-Object System.Windows.Forms.ContextMenuStrip
$openItem = $trayMenu.Items.Add("Open Overlay")
$quitItem = $trayMenu.Items.Add("Quit")
$openItem.Add_Click({
    $script:TargetHwnd = [EmpathyWin32]::GetForegroundWindow()
    Set-FallbackMode "" "Type or paste a message here, then click Rewrite."
    $statusText.Text = "Manual mode"
    Show-TopCenter
})
$quitItem.Add_Click({
    $notifyIcon.Visible = $false
    $notifyIcon.Dispose()
    $window.Close()
    if ($app) { $app.Shutdown() }
})
$notifyIcon.ContextMenuStrip = $trayMenu

# Initial state
Set-ResultState "idle"
Update-ActionButtons

# Dedicated permanent message-only HwndSource for global Ctrl+N (never affected by popup Show/Hide)
$HOTKEY_ID = 9001
$hkParams = New-Object System.Windows.Interop.HwndSourceParameters("EmpathyHotkeySink")
$hkParams.WindowStyle = 0
$hkParams.Width = 0
$hkParams.Height = 0
$hkParams.ParentWindow = [IntPtr]::new(-3) # HWND_MESSAGE
$script:HotkeySource = New-Object System.Windows.Interop.HwndSource($hkParams)
$script:HotkeyHook = [System.Windows.Interop.HwndSourceHook]{
    param($h, $msg, $wParam, $lParam, [ref]$handled)
    if ($msg -eq [EmpathyWin32]::WM_HOTKEY -and $wParam.ToInt32() -eq $HOTKEY_ID) {
        try {
            On-HotkeyTriggered
        } catch {
            [Console]::Error.WriteLine("[Empathy Compiler] Hotkey error: " + $_.Exception.ToString() + "`n" + $_.ScriptStackTrace)
        }
        $handled = $true
    }
    return [IntPtr]::Zero
}
$script:HotkeySource.AddHook($script:HotkeyHook)

$ok = [EmpathyWin32]::RegisterHotKey(
    $script:HotkeySource.Handle,
    $HOTKEY_ID,
    [EmpathyWin32]::MOD_CONTROL -bor [EmpathyWin32]::MOD_NOREPEAT,
    [EmpathyWin32]::VK_N
)
if ($ok) {
    [Console]::Out.WriteLine("[Empathy Compiler] Hotkey Ctrl+N registered.")
} else {
    $errCode = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
    [Console]::Error.WriteLine("[Empathy Compiler] Failed to register Ctrl+N (Win32 error $errCode).")
    [System.Windows.MessageBox]::Show("Could not register global shortcut Ctrl+N (Win32 error $errCode). Another app may already hold it.", "Empathy Compiler") | Out-Null
}

$window.Add_Closed({
    if ($script:HotkeySource) {
        [EmpathyWin32]::UnregisterHotKey($script:HotkeySource.Handle, $HOTKEY_ID) | Out-Null
        $script:HotkeySource.Dispose()
    }
    $notifyIcon.Visible = $false
    $notifyIcon.Dispose()
})

# Global low-level input watcher. While the in-place preview is active, the first
# click/key that would unselect or edit the text restores the original first, then
# replays that input so the interaction continues naturally.
$script:InputFilter = [InputWatcher+FilterDelegate]{
    param([int]$eventId, [int]$x, [int]$y, [int]$flags)
    try {
        if (-not $script:PreviewActive -or $script:IsReverting) { return $false }

        if ($eventId -lt 1000) {
            # Mouse button down: clicks inside the popup belong to the popup itself.
            if ([InputWatcher]::IsOwnWindowAtPoint($x, $y)) { return $false }
            if ($script:InterceptPending) { return $true }
            $script:InterceptPending = $true
            $script:Dispatcher.BeginInvoke([Action]{ Complete-Intercept }) | Out-Null
            return $true
        }

        # Keyboard
        if ([InputWatcher]::IsOwnWindowForeground()) { return $false }
        $vk = $eventId - 1000
        # Ignore pure modifier and lock keys.
        if ($vk -eq 0x10 -or $vk -eq 0x11 -or $vk -eq 0x12 -or $vk -eq 0x5B -or $vk -eq 0x5C -or
            ($vk -ge 0xA0 -and $vk -le 0xA5) -or $vk -eq 0x14 -or $vk -eq 0x90 -or $vk -eq 0x91) {
            return $false
        }
        $ctrlDown = [InputWatcher]::IsControlDown()
        if ($ctrlDown -and $vk -eq 0x4E) {
            # Ctrl+N while previewing toggles the glasses off (restore original, no replay).
            if ($script:InterceptPending) { return $true }
            $script:InterceptPending = $true
            $script:SkipReplay = $true
            $script:SuppressHotkeyUntil = [DateTime]::UtcNow.AddMilliseconds(450)
            $script:Dispatcher.BeginInvoke([Action]{ Complete-Intercept }) | Out-Null
            return $true
        }
        if ($ctrlDown -and $vk -eq 0x43) {
            # Let Ctrl+C copy the previewed text without ending the preview.
            return $false
        }
        if ($script:InterceptPending) { return $true }
        $script:InterceptPending = $true
        $script:Dispatcher.BeginInvoke([Action]{ Complete-Intercept }) | Out-Null
        return $true
    } catch {
        return $false
    }
}

$watcherOk = [InputWatcher]::Install($script:InputFilter)
if (-not $watcherOk) {
    [Console]::Error.WriteLine("[Empathy Compiler] Failed to install global input watcher.")
}

# Keep app alive via WPF Dispatcher until Ctrl+N or tray click
$app = New-Object System.Windows.Application
$app.ShutdownMode = [System.Windows.ShutdownMode]::OnExplicitShutdown
$app.Run() | Out-Null
