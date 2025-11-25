import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  TextInput,
} from "react-native";
import { launchImageLibrary } from "react-native-image-picker";

import { decodeLSB } from "../utils/lsb";

export default function DecodeScreen() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [decoded, setDecoded] = useState(null);
  const [aesKey, setAesKey] = useState("my_very_secret_key_123!");

  const pickImage = () => {
    launchImageLibrary(
      { mediaType: "photo", includeBase64: true, quality: 1 },
      (response) => {
        if (response.didCancel) return;
        if (response.errorCode) {
          Alert.alert("Picker error", response.errorMessage || "Unknown");
          return;
        }
        setSelectedImage(response.assets[0]);
        setDecoded(null);
      }
    );
  };

  const decodeNow = () => {
    if (!selectedImage || !selectedImage.base64) {
      Alert.alert("Select image first", "Please pick an image.");
      return;
    }

    try {
      const result = decodeLSB(selectedImage.base64, { key: aesKey });
      if (result.type === "encrypted") {
        setDecoded({ type: "Encrypted", text: result.text });
      } else if (result.type === "plain") {
        setDecoded({ type: "Plain", text: result.text });
      } else {
        setDecoded({ type: "Unknown", text: result.text });
      }
    } catch (err) {
      Alert.alert("Decode error", err.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Decode Hidden Message</Text>

      <TouchableOpacity style={styles.btn} onPress={pickImage}>
        <Text style={styles.btnText}>Pick Image</Text>
      </TouchableOpacity>

      {selectedImage && (
        <Image source={{ uri: selectedImage.uri }} style={styles.preview} />
      )}

      <TextInput
        style={styles.input}
        placeholder="AES Key (if encrypted)"
        value={aesKey}
        onChangeText={setAesKey}
      />

      <TouchableOpacity style={styles.decodeBtn} onPress={decodeNow}>
        <Text style={styles.decodeText}>Decode</Text>
      </TouchableOpacity>

      {decoded && (
        <View style={{ marginTop: 18 }}>
          <Text style={{ fontWeight: "700" }}>{decoded.type} message:</Text>
          <Text style={{ marginTop: 8 }}>{decoded.text || "(empty)"}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 18, backgroundColor: "#fff" },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  btn: {
    backgroundColor: "#2d8cff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  btnText: { color: "#fff", textAlign: "center", fontWeight: "600" },
  preview: {
    width: "100%",
    height: 260,
    borderRadius: 10,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  decodeBtn: {
    backgroundColor: "#ff8a00",
    padding: 14,
    borderRadius: 10,
  },
  decodeText: { color: "#fff", textAlign: "center", fontWeight: "700" },
});
