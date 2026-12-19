import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  DOCUMENT_CATEGORIES,
  FIELD_LIMITS,
  formatFileSize,
  inferCategoryFromFilename,
  validateMobileDocumentAsset,
} from '../constants/aavanam';
import { uploadVaultDocument } from '../services/vaultApi';

export function UploadDocumentModal({
  visible,
  members,
  defaultMemberId,
  onClose,
  onUploaded,
}) {
  const [memberId, setMemberId] = useState(defaultMemberId || members[0]?.id || '');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Aadhaar Card');
  const [documentNumber, setDocumentNumber] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setMemberId(defaultMemberId || members[0]?.id || '');
      setError('');
    }
  }, [visible, defaultMemberId, members]);

  const applySelectedAsset = (rawAsset) => {
    const check = validateMobileDocumentAsset(rawAsset);
    if (!check.valid) {
      setError(check.reason || 'Invalid file.');
      return;
    }
    setError('');
    setSelectedFile({
      uri: rawAsset.uri,
      fileName: check.fileName,
      fileType: check.fileType,
      mimeType: check.mimeType,
      size: rawAsset.size || rawAsset.fileSize || 0,
    });
    if (!name.trim()) {
      setName(check.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    setCategory(inferCategoryFromFilename(check.fileName));
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      applySelectedAsset(result.assets[0]);
    } catch {
      setError('Could not open document picker.');
    }
  };

  const handleTakePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError('Camera permission is needed to take a photo of a document.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.9,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      applySelectedAsset({
        uri: asset.uri,
        name: asset.fileName || `document_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
        size: asset.fileSize || 0,
      });
    } catch {
      setError('Could not open camera.');
    }
  };

  const handlePickGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Photo library permission is needed to choose an image.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      applySelectedAsset({
        uri: asset.uri,
        name: asset.fileName || `document_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
        size: asset.fileSize || 0,
      });
    } catch {
      setError('Could not open photo gallery.');
    }
  };

  const handleUpload = async () => {
    if (!memberId) {
      setError('Please add a family member first.');
      return;
    }
    if (!selectedFile) {
      setError('Please select a PDF file or take a photo of your document.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter a clear document name.');
      return;
    }

    setError('');
    setUploading(true);
    try {
      const created = await uploadVaultDocument(
        {
          memberId,
          name: name.trim(),
          category,
          documentNumber: documentNumber.trim(),
          description: description.trim(),
        },
        selectedFile,
      );
      setName('');
      setDocumentNumber('');
      setDescription('');
      setSelectedFile(null);
      onUploaded(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Add Document</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} disabled={uploading}>
              <Ionicons name="close" size={22} color={COLORS.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {Boolean(error) && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>1. Choose File or Photo (PDF, JPG, PNG)</Text>
              <View style={styles.pickerRow}>
                <Pressable style={styles.pickerBtn} onPress={() => void handlePickDocument()}>
                  <Ionicons name="document-attach-outline" size={20} color={COLORS.primaryDark} />
                  <Text style={styles.pickerBtnText}>PDF / File</Text>
                </Pressable>
                <Pressable style={styles.pickerBtn} onPress={() => void handlePickGallery()}>
                  <Ionicons name="images-outline" size={20} color={COLORS.primaryDark} />
                  <Text style={styles.pickerBtnText}>Gallery</Text>
                </Pressable>
                <Pressable style={styles.pickerBtn} onPress={() => void handleTakePhoto()}>
                  <Ionicons name="camera-outline" size={20} color={COLORS.primaryDark} />
                  <Text style={styles.pickerBtnText}>Camera</Text>
                </Pressable>
              </View>
              {selectedFile && (
                <View style={styles.selectedFileBox}>
                  <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedFileName} numberOfLines={1}>
                      {selectedFile.fileName}
                    </Text>
                    {selectedFile.size > 0 && (
                      <Text style={styles.selectedFileMeta}>
                        {formatFileSize(selectedFile.size)}
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>2. Family Member</Text>
              {members.length === 0 ? (
                <Text style={styles.helperError}>
                  No family members added yet. Add a member first from the Family tab.
                </Text>
              ) : (
                <View style={styles.chipsWrap}>
                  {members.map((m) => {
                    const active = memberId === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setMemberId(m.id)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {m.name} ({m.relation})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>3. Document Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Rajesh Aadhaar Card"
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
                maxLength={FIELD_LIMITS.DOC_NAME_MAX}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>4. Category</Text>
              <View style={styles.chipsWrap}>
                {DOCUMENT_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Document Number (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. XXXX-XXXX-4829"
                placeholderTextColor="#94A3B8"
                value={documentNumber}
                onChangeText={setDocumentNumber}
                maxLength={FIELD_LIMITS.DOC_NUMBER_MAX}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Notes (Optional)</Text>
              <TextInput
                style={[styles.input, { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]}
                placeholder="Helpful reminder for your family"
                placeholderTextColor="#94A3B8"
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={FIELD_LIMITS.DOC_DESC_MAX}
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose} disabled={uploading}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, (uploading || members.length === 0) && { opacity: 0.6 }]}
              onPress={() => void handleUpload()}
              disabled={uploading || members.length === 0}
            >
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save to Vault</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 20,
    gap: 16,
  },
  errorBox: {
    backgroundColor: COLORS.dangerLight,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  helperError: {
    color: COLORS.danger,
    fontSize: 14,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pickerBtnText: {
    color: COLORS.primaryDark,
    fontWeight: '700',
    fontSize: 13,
  },
  selectedFileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.successLight,
    borderRadius: 12,
    padding: 10,
  },
  selectedFileName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  selectedFileMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  input: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    fontSize: 16,
    color: COLORS.text,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  cancelBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 15,
  },
  saveBtn: {
    flex: 1.5,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
