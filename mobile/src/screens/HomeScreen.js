import React, { useMemo, useState } from 'react';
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
import {
  COLORS,
  formatDateShort,
  formatFileSize,
  normalizeSearchQuery,
} from '../constants/aavanam';

export function HomeScreen({
  profile,
  members,
  documents,
  seedingSample,
  onLoadSampleData,
  onOpenUpload,
  onAddMember,
  onOpenDocumentsTab,
  onOpenFamilyTab,
  onOpenDocument,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members],
  );

  const docCountByMember = useMemo(() => {
    const counts = new Map();
    for (const doc of documents) {
      counts.set(doc.memberId, (counts.get(doc.memberId) || 0) + 1);
    }
    return counts;
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const q = normalizeSearchQuery(searchQuery);
    if (!q) return documents.slice(0, 6);
    return documents.filter((doc) => {
      const m = memberById.get(doc.memberId);
      const haystack = [
        doc.name,
        doc.category,
        doc.description,
        doc.documentNumber,
        doc.fileName,
        m?.name,
        m?.relation,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [documents, memberById, searchQuery]);

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.heroCard}>
        <Text style={styles.familyTitle}>{profile.familyName}</Text>
        <Text style={styles.heroSubtitle}>
          {members.length} family {members.length === 1 ? 'member' : 'members'} · {documents.length}{' '}
          {documents.length === 1 ? 'document' : 'documents'} stored safely
        </Text>

        <View style={styles.quickActionsRow}>
          <Pressable style={styles.primaryAction} onPress={() => onOpenUpload()}>
            <Ionicons name="cloud-upload-outline" size={20} color="#FFFFFF" />
            <Text style={styles.primaryActionText}>Add Document</Text>
          </Pressable>
          <Pressable style={styles.secondaryAction} onPress={onAddMember}>
            <Ionicons name="person-add-outline" size={20} color={COLORS.primaryDark} />
            <Text style={styles.secondaryActionText}>Add Member</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.searchCard}>
        <Ionicons name="search-outline" size={22} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder='Search e.g. "aadhar", "ration", "passport"'
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
        />
        {Boolean(searchQuery) && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
            <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
          </Pressable>
        )}
      </View>

      {members.length === 0 && documents.length === 0 && (
        <View style={styles.emptyStarterCard}>
          <View style={styles.emptyIconBox}>
            <Ionicons name="folder-open-outline" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>Your Family Vault is Ready</Text>
          <Text style={styles.emptySubtitle}>
            Add your family members and upload ID cards, or load sample records to explore how Aavanam works.
          </Text>
          <Pressable
            style={[styles.secondaryAction, { width: '100%', marginTop: 8 }]}
            onPress={onLoadSampleData}
            disabled={seedingSample}
          >
            {seedingSample ? (
              <ActivityIndicator color={COLORS.primaryDark} />
            ) : (
              <>
                <Ionicons name="sparkles-outline" size={18} color={COLORS.primaryDark} />
                <Text style={styles.secondaryActionText}>Load Sample Family Data</Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {members.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Family Members</Text>
            <Pressable onPress={onOpenFamilyTab} hitSlop={8}>
              <Text style={styles.sectionLink}>See All</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.membersStrip}>
            {members.map((member) => {
              const count = docCountByMember.get(member.id) || 0;
              return (
                <Pressable
                  key={member.id}
                  style={styles.memberTile}
                  onPress={() => onOpenDocumentsTab(member.id)}
                >
                  <View style={styles.memberAvatar}>
                    <Text style={styles.memberAvatarText}>
                      {(member.name || 'F').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {member.name}
                  </Text>
                  <Text style={styles.memberRelation} numberOfLines={1}>
                    {member.relation}
                  </Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {count} {count === 1 ? 'doc' : 'docs'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {documents.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {searchQuery ? `Matching Documents (${filteredDocs.length})` : 'Recent Documents'}
            </Text>
            <Pressable onPress={() => onOpenDocumentsTab(undefined)} hitSlop={8}>
              <Text style={styles.sectionLink}>View All</Text>
            </Pressable>
          </View>

          {filteredDocs.length === 0 ? (
            <View style={styles.noResultsCard}>
              <Text style={styles.noResultsText}>
                No documents matched &ldquo;{searchQuery}&rdquo;.
              </Text>
            </View>
          ) : (
            <View style={styles.docsList}>
              {filteredDocs.map((doc) => {
                const member = memberById.get(doc.memberId);
                return (
                  <Pressable
                    key={doc.id}
                    style={styles.docCard}
                    onPress={() => onOpenDocument(doc)}
                  >
                    <View style={styles.docIconBox}>
                      <Ionicons
                        name={doc.fileType === 'PDF' ? 'document-text-outline' : 'image-outline'}
                        size={24}
                        color={COLORS.primary}
                      />
                    </View>
                    <View style={styles.docInfo}>
                      <Text style={styles.docName} numberOfLines={1}>
                        {doc.name}
                      </Text>
                      <Text style={styles.docMeta} numberOfLines={1}>
                        {member ? `${member.name} (${member.relation})` : 'Family'} · {doc.category}
                      </Text>
                      <Text style={styles.docSubMeta}>
                        {doc.fileType} · {formatFileSize(doc.fileSizeBytes)} · {formatDateShort(doc.uploadedAt)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
                  </Pressable>
                );
              })}
            </View>
          )}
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
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  familyTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  heroSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryAction: {
    flex: 1,
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryAction: {
    flex: 1,
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  secondaryActionText: {
    color: COLORS.primaryDark,
    fontSize: 15,
    fontWeight: '700',
  },
  searchCard: {
    minHeight: 54,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    paddingVertical: 10,
  },
  emptyStarterCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionLink: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.primary,
  },
  membersStrip: {
    gap: 10,
    paddingRight: 8,
  },
  memberTile: {
    width: 136,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 6,
  },
  memberAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  memberRelation: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  countBadge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  docsList: {
    gap: 10,
  },
  docCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  docIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docInfo: {
    flex: 1,
    gap: 2,
  },
  docName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  docMeta: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  docSubMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  noResultsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 15,
    color: COLORS.textMuted,
  },
});
