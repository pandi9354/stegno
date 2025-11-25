// src/screens/EncodeScreen.js
import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, TextInput, Image, StyleSheet, Alert, Platform,
} from "react-native";
import { launchImageLibrary } from "react-native-image-picker";
import CameraRoll from "@react-native-camera-roll/camera-roll";
import RNFS from "react-native-fs";
import ImageResizer from "react-native-image-resizer";
import { requestAndroidWritePermission } from "../utils/permissions";
import { encodeEncryptedMessage } from "../utils/lsb";

export default function EncodeScreen() {
  const [message, setMessage] = useState("");
  const [selectedImage, setSelectedImage] = useState(null); // { uri, base64, type }
  const [encodedBase64, setEncodedBase64] = useState(null);
  const [aesKey, setAesKey] = useState("my_very_secret_key_123!");

  const pickImage = () => {
    launchImageLibrary({ mediaType: "photo", includeBase64: false, quality: 1 }, async (response) => {
      if (response.didCancel) return;
      if (response.errorCode) {
        Alert.alert("Picker error", response.errorMessage || "Unknown");
        return;
      }
      const asset = response.assets[0];
      // store minimal info; we'll read/convert later
      setSelectedImage({ uri: asset.uri, type: asset.type, fileName: asset.fileName });
      setEncodedBase64(null);
    });
  };

  // Helper: ensure we have PNG base64 (if jpeg -> convert to PNG)
  async function ensurePngBase64(asset) {
    // asset: { uri, type }
    // If base64 is provided directly you'd use it; here we read file and convert if needed.
    let uri = asset.uri;
    const isPNG = asset.type === "image/png" || (asset.fileName && asset.fileName.endsWith(".png"));

    if (!isPNG) {
      // convert to PNG using ImageResizer
      const converted = await ImageResizer.createResizedImage(
        uri,
        1200, // max width (keeps quality)
        1200,
        "PNG",
        100,
        0,
        undefined,
        false,
        { mode: "contain", onlyScaleDown: false }
      );
      uri = converted.uri;
    }

    // Read file to base64
    // For Android content URIs (content://) RNFS may need special handling; RNFS supports content URIs on Android
    const path = uri.startsWith("file://") ? uri.replace("file://", "") : uri;
    const base64 = await RNFS.readFile(path, "base64");
    return base64; // no data: prefix
  }

  const encodeNow = async () => {
    if (!selectedImage) {
      Alert.alert("Select Image", "Please pick an image first.");
      return;
    }
    if (!message.trim()) {
      Alert.alert("Enter message", "Please enter a secret message.");
      return;
    }
    if (!aesKey || aesKey.length < 4) {
      Alert.alert("AES key", "Please enter a key (min 4 chars).");
      return;
    }

    try {
      const base64Png = await ensurePngBase64(selectedImage); // base64 without prefix
      // encodeEncryptedMessage will AES-encrypt the message and embed in PNG tEXt chunk
      const outBase64 = encodeEncryptedMessage(base64Png, message, aesKey);
      setEncodedBase64(outBase64);
      Alert.alert("Success", "Message encoded into PNG.");
    } catch (err) {
      console.log("ENCODE ERROR:", err);
      Alert.alert("Encoding error", err.message || String(err));
    }
  };

  const saveToGallery = async () => {
    if (!encodedBase64) {
      Alert.alert("No encoded image", "Encode an image first.");
      return;
    }
    const permission = await requestAndroidWritePermission();
    if (!permission) {
      Alert.alert("Permission Denied", "Enable storage permission.");
      return;
    }

    try {
      const filename = `stego_${Date.now()}.png`;
      const filePath = Platform.OS === "android"
        ? `${RNFS.ExternalDirectoryPath}/${filename}`
        : `${RNFS.DocumentDirectoryPath}/${filename}`;

      await RNFS.writeFile(filePath, encodedBase64, "base64");

      const savedUri = await CameraRoll.save(filePath, { type: "photo", album: "StegoApp" });
      Alert.alert("Saved Successfully", savedUri);
    } catch (err) {
      console.log("SAVE ERROR:", err);
      Alert.alert("Save error", err.message || String(err));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Encode Message</Text>

      <TouchableOpacity style={styles.btn} onPress={pickImage}>
        <Text style={styles.btnText}>Pick Image (PNG or JPG)</Text>
      </TouchableOpacity>

      {selectedImage && <Image source={{ uri: selectedImage.uri }} style={styles.preview} />}

      <TextInput style={styles.input} placeholder="Secret message" value={message} onChangeText={setMessage} multiline />
      <TextInput style={styles.input} placeholder="AES key" value={aesKey} onChangeText={setAesKey} />

      <TouchableOpacity style={styles.encodeBtn} onPress={encodeNow}>
        <Text style={styles.encodeText}>Encode (AES)</Text>
      </TouchableOpacity>

      {encodedBase64 && (
        <>
          <Text style={{ marginTop: 12, fontWeight: "600" }}>Encoded preview:</Text>
          <Image source={{ uri: `data:image/png;base64,${encodedBase64}` }} style={styles.preview} />
          <TouchableOpacity style={styles.saveBtn} onPress={saveToGallery}>
            <Text style={styles.saveText}>Save to Gallery</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 18, backgroundColor: "#fff" },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  btn: { backgroundColor: "#2d8cff", padding: 12, borderRadius: 8, marginBottom: 10 },
  btnText: { color: "#fff", textAlign: "center", fontWeight: "600" },
  preview: { width: "100%", height: 260, borderRadius: 10, marginBottom: 12, resizeMode: "contain" },
  input: { borderWidth: 1, borderColor: "#ddd", padding: 12, borderRadius: 8, marginBottom: 12 },
  encodeBtn: { backgroundColor: "#20bf6b", padding: 14, borderRadius: 10 },
  encodeText: { color: "#fff", textAlign: "center", fontWeight: "700" },
  saveBtn: { backgroundColor: "#4b7bec", padding: 12, borderRadius: 10, marginTop: 12 },
  saveText: { color: "#fff", textAlign: "center", fontWeight: "700" },
});






// import React, { useState } from "react";
// import {
//   View,
//   Text,
//   TouchableOpacity,
//   TextInput,
//   Image,
//   StyleSheet,
//   Alert,
//   Platform,
// } from "react-native";

// import { launchImageLibrary } from "react-native-image-picker";
// import { CameraRoll } from "@react-native-camera-roll/camera-roll"; // ✅ FIXED IMPORT
// import RNFS from "react-native-fs";
// import { requestAndroidWritePermission } from "../utils/permissions";
// import { encodeLSB } from "../utils/lsb";

// export default function EncodeScreen() {
//   const [message, setMessage] = useState("");
//   const [selectedImage, setSelectedImage] = useState(null);
//   const [encodedBase64, setEncodedBase64] = useState(null);
//   const [useAES, setUseAES] = useState(false);
//   const [aesKey, setAesKey] = useState("my_very_secret_key_123!");

//   // 📌 PICK IMAGE
//   const pickImage = () => {
//     launchImageLibrary(
//       { mediaType: "photo", includeBase64: true, quality: 1 },
//       (response) => {
//         if (response.didCancel) return;
//         if (response.errorCode) {
//           Alert.alert("Picker error", response.errorMessage || "Unknown");
//           return;
//         }
//         setSelectedImage(response.assets[0]);
//         setEncodedBase64(null);
//       }
//     );
//   };

//   // 📌 ENCODE IMAGE
//   const encodeNow = async () => {
//     if (!selectedImage || !selectedImage.base64) {
//       Alert.alert("Select Image", "Please pick an image first.");
//       return;
//     }

//     if (!message.trim()) {
//       Alert.alert("Enter message", "Please enter a secret message.");
//       return;
//     }

//     try {
//       const encoded = encodeLSB(selectedImage.base64, message, {
//         useAES,
//         key: aesKey,
//       });

//       setEncodedBase64(encoded);
//       Alert.alert("Success", "Message encoded into image.");
//     } catch (err) {
//       Alert.alert("Encoding error", err.message);
//     }
//   };

//   // 📌 SAVE TO GALLERY (WORKING)
//  const saveToGallery = async () => {
//   if (!encodedBase64) {
//     Alert.alert("No encoded image", "Encode an image first.");
//     return;
//   }

//   const permission = await requestAndroidWritePermission();
//   if (!permission) {
//     Alert.alert("Permission Denied", "Enable storage permission.");
//     return;
//   }

//   try {
//     const filename = `stego_${Date.now()}.png`;
//     const filePath =
//       Platform.OS === "android"
//         ? `${RNFS.ExternalDirectoryPath}/${filename}`
//         : `${RNFS.DocumentDirectoryPath}/${filename}`;

//     // 🔥 Save the FULL PNG base64 (NO data:image/... prefix)
//     await RNFS.writeFile(filePath, encodedBase64, "base64");

//     const savedUri = await CameraRoll.save(filePath, {
//       type: "photo",
//       album: "StegoApp",
//     });

//     Alert.alert("Saved Successfully", savedUri);
//   } catch (err) {
//     Alert.alert("Save error", err.message || String(err));
//   }
// };


//   return (
//     <View style={styles.container}>
//       <Text style={styles.title}>Encode Message</Text>

//       <TouchableOpacity style={styles.btn} onPress={pickImage}>
//         <Text style={styles.btnText}>Pick Image</Text>
//       </TouchableOpacity>

//       {selectedImage && (
//         <Image source={{ uri: selectedImage.uri }} style={styles.preview} />
//       )}

//       <TextInput
//         style={styles.input}
//         placeholder="Secret message"
//         value={message}
//         onChangeText={setMessage}
//         multiline
//       />

//       <View style={{ flexDirection: "row", marginBottom: 12 }}>
//         <TouchableOpacity
//           style={[styles.smallBtn, useAES && styles.smallBtnActive]}
//           onPress={() => setUseAES(!useAES)}
//         >
//           <Text style={styles.smallBtnText}>
//             {useAES ? "AES: ON" : "AES: OFF"}
//           </Text>
//         </TouchableOpacity>

//         {useAES && (
//           <TextInput
//             style={[styles.input, { flex: 1, marginLeft: 8 }]}
//             placeholder="AES key"
//             value={aesKey}
//             onChangeText={setAesKey}
//           />
//         )}
//       </View>

//       <TouchableOpacity style={styles.encodeBtn} onPress={encodeNow}>
//         <Text style={styles.encodeText}>Encode</Text>
//       </TouchableOpacity>

//       {encodedBase64 && (
//         <>
//           <Text style={{ marginTop: 12, fontWeight: "600" }}>
//             Encoded preview:
//           </Text>
//           <Image
//             source={{ uri: `data:image/png;base64,${encodedBase64}` }}
//             style={styles.preview}
//           />

//           <TouchableOpacity style={styles.saveBtn} onPress={saveToGallery}>
//             <Text style={styles.saveText}>Save to Gallery</Text>
//           </TouchableOpacity>
//         </>
//       )}
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: { flex: 1, padding: 18, backgroundColor: "#fff" },
//   title: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
//   btn: {
//     backgroundColor: "#2d8cff",
//     padding: 12,
//     borderRadius: 8,
//     marginBottom: 10,
//   },
//   btnText: { color: "#fff", textAlign: "center", fontWeight: "600" },
//   preview: {
//     width: "100%",
//     height: 260,
//     borderRadius: 10,
//     marginBottom: 12,
//     resizeMode: "cover",
//   },
//   input: {
//     borderWidth: 1,
//     borderColor: "#ddd",
//     padding: 12,
//     borderRadius: 8,
//     marginBottom: 12,
//   },
//   smallBtn: {
//     padding: 10,
//     backgroundColor: "#eee",
//     borderRadius: 8,
//   },
//   smallBtnActive: { backgroundColor: "#a9d1ff" },
//   smallBtnText: { fontWeight: "600" },
//   encodeBtn: {
//     backgroundColor: "#20bf6b",
//     padding: 14,
//     borderRadius: 10,
//     marginTop: 4,
//   },
//   encodeText: { color: "#fff", textAlign: "center", fontWeight: "700" },
//   saveBtn: {
//     backgroundColor: "#4b7bec",
//     padding: 12,
//     borderRadius: 10,
//     marginTop: 12,
//   },
//   saveText: { color: "#fff", textAlign: "center", fontWeight: "700" },
// });
