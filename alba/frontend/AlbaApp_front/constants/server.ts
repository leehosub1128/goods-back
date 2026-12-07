import { Platform } from "react-native";

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ||
    (Platform.OS === "android" ? "http://10.0.2.2:8081" : "http://localhost:8081")).replace(/\/+$/, "");
