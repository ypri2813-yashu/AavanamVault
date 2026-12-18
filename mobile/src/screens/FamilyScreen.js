import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/aavanam';

export function FamilyScreen({
  members,
  documents,
  onAddMember,
  onUploadForMember,
  onViewMemberDocuments,
  onRemoveMember,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const docCountByMember = useMemo(() => {
    const map = new Map();
    for (const doc of documents) {
      map.set(doc.memberId, (map.get(doc.memberId) || 0) + 1);
    }
    return map;
  }, [documents]);

  const handleConfirmDelete = async (memberId) => {
    setDeletingId(memberId);
    try {
      await onRemoveMember(memberId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Family Members</Text>
          <Text style={styles.subtitle}>Manage people in your family vault.</Text>
        </View>
        <Pressable style={styles.addBtn} onPress={onAddMember}>
          <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>

      {members.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="people-outline" size={40} color={COLORS.primary} />
          <Text style={styles.emptyTitle}>No Family Members Yet</Text>
          <Text style={styles.emptyText}>
            Add yourself, parents, spouse, or children so every document stays organized.
          </Text>
          <Pressable style={styles.addBtnLarge} onPress={onAddMember}>
            <Text style={styles.addBtnText}>Add First Family Member</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.list}>
          {members.map((member) => {
            const count = docCountByMember.get(member.id) || 0;
            const isConfirming = confirmDeleteId === member.id;
            const isDeleting = deletingId === member.id;

            return (
              <View key={member.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(member.name || 'F').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>{member.name}</Text>
                    <Text style={styles.memberRelation}>
                      {member.relation} · {count} {count === 1 ? 'document' : 'documents'}
                    </Text>
                    {Boolean(member.phone) && (
                      <Text style={styles.memberExtra}>{member.phone}</Text>
                    )}
                  </View>
                </View>

                {isConfirming ? (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmText}>
                      Delete {member.name} and their {count} {count === 1 ? 'document' : 'documents'}?
                    </Text>
                    <View style={styles.confirmButtons}>
                      <Pressable
                        style={styles.cancelBtn}
                        onPress={() => setConfirmDeleteId(null)}
                        disabled={isDeleting}
                      >
                        <Text style={styles.cancelBtnText}>Cancel</Text>
                      </Pressable>
                      <Pressable
                        style={styles.deleteConfirmBtn}
                        onPress={() => void handleConfirmDelete(member.id)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                          <Text style={styles.deleteConfirmText}>Yes, Delete</Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.actionsRow}>
                    <Pressable
                      style={styles.actionChipPrimary}
                      onPress={() => onViewMemberDocuments(member.id)}
                    >
                      <Ionicons name="folder-open-outline" size={16} color={COLORS.primaryDark} />
                      <Text style={styles.actionChipPrimaryText}>Documents</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionChipPrimary}
                      onPress={() => onUploadForMember(member.id)}
                    >
                      <Ionicons name="add-circle-outline" size={16} color={COLORS.primaryDark} />
                      <Text style={styles.actionChipPrimaryText}>Upload</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionChipDanger}
                      onPress={() => setConfirmDeleteId(member.id)}
                    >
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  addBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addBtnLarge: {
    minHeight: 50,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  memberName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  memberRelation: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  memberExtra: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionChipPrimary: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionChipPrimaryText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  actionChipDanger: {
    width: 48,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: COLORS.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBox: {
    backgroundColor: COLORS.dangerLight,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  confirmText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 14,
  },
  deleteConfirmBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirmText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
