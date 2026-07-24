import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// PIN storage helper.
//
// SecureStore is the primary store. Web has no SecureStore implementation, so
// fall back to AsyncStorage there. On native, also probe AsyncStorage on first
// read so users from earlier (plaintext) builds get silently migrated and the
// plaintext copy is removed.

export type PinRecord = { enabled: boolean; pin: string };

function legacyKey(userKey: string): string {
  return `public_work_pin_${userKey}`;
}

function secureKey(userKey: string): string {
  // SecureStore disallows ' ', '+' and most non-alnum chars in keys; sanitize.
  return `public_work_pin_${userKey.replace(/[^A-Za-z0-9._-]/g, "_")}`;
}

async function isSecureStoreAvailable(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function readPinData(userKey: string): Promise<PinRecord | null> {
  if (!userKey) return null;
  const sKey = secureKey(userKey);
  const lKey = legacyKey(userKey);
  try {
    if (await isSecureStoreAvailable()) {
      const raw = await SecureStore.getItemAsync(sKey);
      if (raw) return JSON.parse(raw) as PinRecord;
      // Migrate from legacy AsyncStorage (plaintext) if present.
      const legacy = await AsyncStorage.getItem(lKey);
      if (legacy) {
        try {
          const parsed = JSON.parse(legacy) as PinRecord;
          await SecureStore.setItemAsync(sKey, JSON.stringify(parsed));
          await AsyncStorage.removeItem(lKey).catch(() => {});
          return parsed;
        } catch {
          await AsyncStorage.removeItem(lKey).catch(() => {});
          return null;
        }
      }
      return null;
    }
    // Web / SecureStore unavailable — fall back to AsyncStorage (no migration needed).
    const raw = await AsyncStorage.getItem(lKey);
    return raw ? (JSON.parse(raw) as PinRecord) : null;
  } catch {
    return null;
  }
}

export async function writePinData(userKey: string, data: PinRecord): Promise<void> {
  if (!userKey) return;
  const sKey = secureKey(userKey);
  const lKey = legacyKey(userKey);
  try {
    if (await isSecureStoreAvailable()) {
      await SecureStore.setItemAsync(sKey, JSON.stringify(data));
      // Clean up any leftover plaintext copy.
      await AsyncStorage.removeItem(lKey).catch(() => {});
    } else {
      await AsyncStorage.setItem(lKey, JSON.stringify(data));
    }
  } catch {
    // Best-effort — swallow rather than break the settings flow.
  }
}

export async function deletePinData(userKey: string): Promise<void> {
  if (!userKey) return;
  const sKey = secureKey(userKey);
  const lKey = legacyKey(userKey);
  try {
    if (await isSecureStoreAvailable()) {
      await SecureStore.deleteItemAsync(sKey).catch(() => {});
    }
    await AsyncStorage.removeItem(lKey).catch(() => {});
  } catch {
    // ignore
  }
}
