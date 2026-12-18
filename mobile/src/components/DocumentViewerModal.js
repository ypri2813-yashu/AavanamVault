import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatDateShort, formatFileSize } from '../constants/aavanam';
import { getSignedDocumentUrl } from '../services/vaultApi';

export function DocumentViewerModal({ document: vaultDoc, member, onClose, onDelete }) {
  const [signedUrl, setSignedUrl] = useState(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    setSignedUrl(null);
    setError('');

    if (!vaultDoc || vaultDoc.isSample || !vaultDoc.storagePath) {
      return;
    }

    let cancelled = false;
    async function loadSignedUrl() {
      setLoadingUrl(true);
      try {
        const res = await getSignedDocumentUrl(vaultDoc.id);
        if (!cancelled && res?.signedUrl) {
          setSignedUrl(res.signedUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load secure preview.');
        }
      } finally {
        if (!cancelled) setLoadingUrl(false);
      }
    }

    void loadSignedUrl();
    return () => {
      cancelled = true;
    };
  }, [vaultDoc]);

  if (!vaultDoc) return null;

  const isSample = Boolean(vaultDoc.isSample || !vaultDoc.storagePath);
  const isImage = vaultDoc.fileType === 'JPG' || vaultDoc.fileType === 'PNG';

  const handleOpenExternal = async () => {
    if (!signedUrl) return;
    setBusyAction(true);
    try {
      const fresh = await getSignedDocumentUrl(vaultDoc.id);
      await WebBrowser.openBrowserAsync(fresh.signedUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open document.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleShareOrDownload = async () => {
    setBusyAction(true);
    setError('');
    try {
      const fresh = await getSignedDocumentUrl(vaultDoc.id);
      const safeName = (vaultDoc.fileName || 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
      const localUri = `${FileSystem.cacheDirectory}${safeName}`;
      const downloadRes = await FileSystem.downloadAsync(fresh.signedUrl, localUri);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri, {
          mimeType: fresh.mimeType || vaultDoc.mimeType,
          dialogTitle: vaultDoc.name,
        });
      } else {
        await WebBrowser.openBrowserAsync(fresh.signedUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    setBusyAction(true);
    try {
      await onDelete(vaultDoc);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <Modal visible={Boolean(vaultDoc)} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {vaultDoc.name}
              </Text>
              <Text style={styles.subtitle}>
                {member ? `${member.name} (${member.relation})` : 'Family Member'} · {vaultDoc.category}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={COLORS.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {Boolean(error) && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.previewBox}>
              {loadingUrl ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={COLORS.primary} />
                  <Text style={styles.loadingText}>Preparing secure preview...</Text>
                </View>
              ) : isSample ? (
                <View style={styles.centerBox}>
                  <Ionicons name="document-text-outline" size={44} color={COLORS.primary} />
                  <Text style={styles.sampleTitle}>Sample Reference Record</Text>
                  <Text style={styles.sampleText}>
                    This is a starter sample card. Upload a real PDF or photo to preview and share the stored file.
                  </Text>
                </View>
              ) : isImage && signedUrl ? (
                <Image source={{ uri: signedUrl }} style={styles.previewImage} resizeMode="contain" />
              ) : (
                <View style={styles.centerBox}>
                  <Ionicons name="document-text-outline" size={48} color={COLORS.primary} />
                  <Text style={styles.sampleTitle}>{vaultDoc.fileName}</Text>
                  <Text style={styles.sampleText}>
                    PDF document protected in private storage. Tap Open PDF to view securely.
                  </Text>
                  {signedUrl && (
                    <Pressable
                      style={styles.openPdfBtn}
                      onPress={() => void handleOpenExternal()}
                      disabled={busyAction}
                    >
                      <Ionicons name="open-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.openPdfText}>Open PDF</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>

            <View style={styles.detailsCard}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Document Number</Text>
                <Text style={styles.detailValue}>{vaultDoc.documentNumber || 'Not added'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Added On</Text>
                <Text style={styles.detailValue}>{formatDateShort(vaultDoc.uploadedAt)}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>File Type &amp; Size</Text>
                <Text style={styles.detailValue}>
                  {vaultDoc.fileType} · {formatFileSize(vaultDoc.fileSizeBytes)}
                </Text>
              </View>
              {Boolean(vaultDoc.description) && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Notes</Text>
                  <Text style={styles.detailValue}>{vaultDoc.description}</Text>
                </View>
              )}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            {confirmDelete ? (
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>Delete permanently?</Text>
                <Pressable
                  style={styles.cancelBtn}
                  onPress={() => setConfirmDelete(false)}
                  disabled={busyAction}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={styles.deleteBtnSolid}
                  onPress={() => void handleConfirmDelete()}
                  disabled={busyAction}
                >
                  <Text style={styles.deleteBtnSolidText}>Yes, Delete</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.footerActions}>
                <Pressable
                  style={styles.deleteBtnLight}
                  onPress={() => setConfirmDelete(true)}
                  disabled={busyAction}
                >
                  <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
                  <Text style={styles.deleteBtnLightText}>Delete</Text>
                </Pressable>

                {!isSample && (
                  <Pressable
                    style={[styles.primaryActionBtn, busyAction && { opacity: 0.6 }]}
                    onPress={() => void handleShareOrDownload()}
                    disabled={busyAction}
                  >
                    {busyAction ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                        <Text style={styles.primaryActionText}>Save / Share</Text>
                      </>
                    )}
                  </Pressable>
                )}
              </View>
            )}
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
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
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
    padding: 16,
    gap: 14,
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
  previewBox: {
    backgroundColor: COLORS.background,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 240,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  centerBox: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  previewImage: {
    width: '100%',
    height: 300,
  },
  sampleTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  sampleText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  openPdfBtn: {
    marginTop: 6,
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  openPdfText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
  },
  detailRow: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  deleteBtnLight: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: COLORS.dangerLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnLightText: {
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 15,
  },
  primaryActionBtn: {
    flex: 1.5,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  confirmLabel: {
    flex: 1,
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 14,
  },
  cancelBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
  },
  cancelText: {
    color: COLORS.text,
    fontWeight: '700',
  },
  deleteBtnSolid: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.danger,
    justifyContent: 'center',
  },
  deleteBtnSolidText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
