import React, { useMemo, useState } from 'react';
import {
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

export function DocumentsScreen({
  documents,
  members,
  selectedMemberId,
  onSelectMemberFilter,
  onOpenUpload,
  onOpenDocument,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members],
  );

  const filteredDocuments = useMemo(() => {
    const q = normalizeSearchQuery(searchQuery);
    return documents.filter((doc) => {
      if (selectedMemberId && doc.memberId !== selectedMemberId) {
        return false;
      }
      if (!q) return true;
      const member = memberById.get(doc.memberId);
      const haystack = [
        doc.name,
        doc.category,
        doc.description,
        doc.documentNumber,
        doc.fileName,
        member?.name,
        member?.relation,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [documents, memberById, searchQuery, selectedMemberId]);

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>All Documents</Text>
          <Text style={styles.subtitle}>Tap any document to view, download, or share.</Text>
        </View>
        <Pressable
          style={styles.addBtn}
          onPress={() => onOpenUpload(selectedMemberId)}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>

      <View style={styles.searchCard}>
        <Ionicons name="search-outline" size={22} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder='Search name, number, e.g. "aadhar"'
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {Boolean(searchQuery) && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
            <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
          </Pressable>
        )}
      </View>

      {members.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChips}
        >
          <Pressable
            style={[
              styles.filterChip,
              !selectedMemberId && styles.filterChipActive,
            ]}
            onPress={() => onSelectMemberFilter(undefined)}
          >
            <Text
              style={[
                styles.filterChipText,
                !selectedMemberId && styles.filterChipTextActive,
              ]}
            >
              Everyone
            </Text>
          </Pressable>
          {members.map((member) => {
            const active = selectedMemberId === member.id;
            return (
              <Pressable
                key={member.id}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => onSelectMemberFilter(active ? undefined : member.id)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {member.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {filteredDocuments.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="document-outline" size={40} color={COLORS.primary} />
          <Text style={styles.emptyTitle}>No Documents Found</Text>
          <Text style={styles.emptyText}>
            {searchQuery || selectedMemberId
              ? 'Try clearing your search filter or upload a new document.'
              : 'Upload your family ID cards, certificates, or property papers.'}
          </Text>
          <Pressable
            style={styles.addBtnLarge}
            onPress={() => onOpenUpload(selectedMemberId)}
          >
            <Text style={styles.addBtnText}>Upload Document</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.docsList}>
          {filteredDocuments.map((doc) => {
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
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
    gap: 4,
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
  searchCard: {
    minHeight: 52,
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
  filterChips: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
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
});
