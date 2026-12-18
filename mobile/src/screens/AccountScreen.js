import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FIELD_LIMITS, formatDateShort } from '../constants/aavanam';

export function AccountScreen({
  profile,
  members,
  documents,
  onUpdateFamilyName,
  onLogout,
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.familyName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setError('Family vault name cannot be empty.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onUpdateFamilyName(trimmed);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save family name.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Account &amp; Settings</Text>
      <Text style={styles.subtitle}>Manage your family vault name or sign out safely.</Text>

      <View style={styles.card}>
        <View style={styles.profileHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="shield-checkmark" size={28} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.familyName}>{profile.familyName}</Text>
            <Text style={styles.email}>{profile.email}</Text>
          </View>
          {!editing && (
            <Pressable
              style={styles.editBtn}
              onPress={() => {
                setDraftName(profile.familyName);
                setError('');
                setEditing(true);
              }}
            >
              <Ionicons name="pencil-outline" size={16} color={COLORS.primaryDark} />
              <Text style={styles.editBtnText}>Rename</Text>
            </Pressable>
          )}
        </View>

        {editing && (
          <View style={styles.editBox}>
            {Boolean(error) && <Text style={styles.errorText}>{error}</Text>}
            <TextInput
              style={styles.input}
              value={draftName}
              onChangeText={setDraftName}
              maxLength={FIELD_LIMITS.FAMILY_NAME_MAX}
              placeholder="Enter family vault name"
            />
            <View style={styles.editButtons}>
              <Pressable style={styles.cancelBtn} onPress={() => setEditing(false)} disabled={saving}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={() => void handleSave()} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>Documents</Text>
            <Text style={styles.statValue}>{documents.length}</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>Members</Text>
            <Text style={styles.statValue}>{members.length}</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>Created</Text>
            <Text style={styles.statDate}>{formatDateShort(profile.createdAt)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.securityCard}>
        <Ionicons name="lock-closed" size={24} color={COLORS.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.securityTitle}>Private Storage &amp; Signed Access</Text>
          <Text style={styles.securityDesc}>
            Files are uploaded through your authenticated Spring Boot API into a private Supabase
            bucket. Document previews use temporary short-lived signed URLs verified for your account.
          </Text>
        </View>
      </View>

      <Pressable style={styles.logoutBtn} onPress={() => void onLogout()}>
        <Ionicons name="log-out-outline" size={20} color="#FFFFFF" />
        <Text style={styles.logoutBtnText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: -10,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  familyName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  email: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  editBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editBtnText: {
    color: COLORS.primaryDark,
    fontWeight: '700',
    fontSize: 13,
  },
  editBox: {
    gap: 10,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    fontSize: 16,
    color: COLORS.text,
  },
  editButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: COLORS.text,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 14,
    gap: 8,
  },
  statCell: {
    flex: 1,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 2,
  },
  statDate: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 6,
  },
  securityCard: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
  },
  securityTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  securityDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
    lineHeight: 19,
  },
  logoutBtn: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: COLORS.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
