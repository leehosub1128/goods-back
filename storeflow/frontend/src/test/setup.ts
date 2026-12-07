import {vi} from 'vitest';
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}));

vi.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

vi.mock('expo-font', () => ({
  useFonts: () => [true],
}));

vi.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: vi.fn(),
  requestMediaLibraryPermissionsAsync: vi.fn(),
}));

vi.mock('expo-file-system', () => ({
  File: vi.fn(),
  Paths: {cache: 'file:///cache/'},
  downloadAsync: vi.fn(),
  writeAsStringAsync: vi.fn(),
}));

vi.mock('expo-sharing', () => ({
  isAvailableAsync: vi.fn(),
  shareAsync: vi.fn(),
}));

vi.mock('../components/motionRuntime', () => {
  class Value {
    constructor(readonly value: number) {}
    setValue() {}
    stopAnimation() {}
    addListener() { return ''; }
    removeListener() {}
    interpolate() { return 0; }
  }
  const handle = {start: (done?: (result: {finished: boolean}) => void) => done?.({finished: true}), stop: () => {}};
  return {
    AccessibilityInfo: {isReduceMotionEnabled: async () => false, addEventListener: () => ({remove: () => {}})},
    Animated: {View: 'View', Value, timing: () => handle, sequence: () => handle, delay: () => handle},
    Easing: {bezier: () => (value: number) => value},
    motionEnabled: false,
    useNativeDriver: false,
  };
});

vi.mock('expo-print', () => ({
  printToFileAsync: vi.fn(),
}));

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readonly url: string;
  readyState = MockWebSocket.CONNECTING;
  binaryType = 'blob';
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(url: string) {
    this.url = url;
  }

  send(): void {}

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
  }
}

vi.stubGlobal('WebSocket', MockWebSocket);
