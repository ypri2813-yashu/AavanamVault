import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged } from 'firebase/auth';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from './src/constants/aavanam';
import { auth, resendVerificationEmail, signOutUser } from './src/lib/firebase';
import {
  deleteFamilyMember,
  deleteVaultDocument,
  ensureFamilyProfile,
  fetchFamilyVault,
  renameFamilyVault,
  seedSampleVault,
} from './src/services/vaultApi';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { FamilyScreen } from './src/screens/FamilyScreen';
import { DocumentsScreen } from './src/screens/DocumentsScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { AddMemberModal } from './src/components/AddMemberModal';
import { UploadDocumentModal } from './src/components/UploadDocumentModal';
import { DocumentViewerModal } from './src/components/DocumentViewerModal';

const TABS = [
  { id: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { id: 'family', label: 'Family', icon: 'people-outline', activeIcon: 'people' },
  { id: 'documents', label: 'Documents', icon: 'document-text-outline', activeIcon: 'document-text' },
  { id: 'account', label: 'Account', icon: 'person-outline', activeIcon: 'person' },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loadingVault, setLoadingVault] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);
  const [vaultError, setVaultError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  const [activeTab, setActiveTab] = useState('home');
  const [selectedMemberId, setSelectedMemberId] = useState(undefined);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadDefaultMemberId, setUploadDefaultMemberId] = useState(undefined);
  const [viewingDocument, setViewingDocument] = useState(null);

  const loadUserVault = useCallback(async (currentUser) => {
    if (!currentUser) return;
    setVaultError('');
    setLoadingVault(true);
    try {
      await currentUser.reload().catch(() => undefined);
      const refreshedUser = auth.currentUser || currentUser;
      setFirebaseUser(refreshedUser);
      if (!refreshedUser.emailVerified) {
        setVaultError('Please verify your email address from your inbox, then tap Try Again.');
        return;
      }
      const userProfile = await ensureFamilyProfile(refreshedUser);
      setProfile(userProfile);
      const vault = await fetchFamilyVault();
      setMembers(vault.members);
      setDocuments(vault.documents);
    } catch (err) {
      setVaultError(
        err instanceof Error
          ? err.message
          : 'Unable to load your family vault. Please check your connection.',
      );
    } finally {
      setLoadingVault(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      setVerificationSent(false);
      if (!user) {
        setProfile(null);
        setMembers([]);
        setDocuments([]);
        setVaultError('');
        setLoadingVault(false);
        return;
      }
      void loadUserVault(user);
    });

    return () => unsubscribe();
  }, [loadUserVault]);

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members],
  );

  const handleLogout = async () => {
    await signOutUser();
    setViewingDocument(null);
    setUploadModalOpen(false);
    setAddMemberOpen(false);
    setActiveTab('home');
  };

  const handleResendVerification = async () => {
    await resendVerificationEmail().catch(() => undefined);
    setVerificationSent(true);
  };

  const handleLoadSampleData = async () => {
    setSeedingSample(true);
    try {
      const seeded = await seedSampleVault();
      setMembers(seeded.members || []);
      setDocuments(seeded.documents || []);
    } finally {
      setSeedingSample(false);
    }
  };

  const handleMemberAdded = (member) => {
    setMembers((prev) => [...prev, member]);
  };

  const handleRemoveMember = async (memberId) => {
    const memberDocs = documents.filter((d) => d.memberId === memberId);
    await deleteFamilyMember(memberId, memberDocs);
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    setDocuments((prev) => prev.filter((d) => d.memberId !== memberId));
  };

  const handleDocumentUploaded = (doc) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const handleDeleteDocument = async (doc) => {
    await deleteVaultDocument(doc);
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    if (viewingDocument?.id === doc.id) {
      setViewingDocument(null);
    }
  };

  const handleUpdateFamilyName = async (newName) => {
    const updated = await renameFamilyVault(newName);
    setProfile((prev) => (prev ? { ...prev, familyName: updated.familyName } : updated));
  };

  const openUploadModal = (defaultId) => {
    setUploadDefaultMemberId(defaultId);
    setUploadModalOpen(true);
  };

  const openDocumentsTabWithMember = (memberId) => {
    setSelectedMemberId(memberId);
    setActiveTab('documents');
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {!authReady ? (
        <SafeAreaView style={styles.centerScreen}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Opening Aavanam...</Text>
        </SafeAreaView>
      ) : !firebaseUser ? (
        <SafeAreaView style={styles.safeArea}>
          <AuthScreen />
        </SafeAreaView>
      ) : loadingVault || !profile ? (
        <SafeAreaView style={styles.centerScreen}>
          {vaultError ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorCardText}>{vaultError}</Text>
              {verificationSent && (
                <Text style={styles.infoSmall}>Verification email resent. Check your inbox.</Text>
              )}
              <View style={styles.errorCardActions}>
                <Pressable
                  style={styles.retryBtn}
                  onPress={() => void loadUserVault(firebaseUser)}
                >
                  <Text style={styles.retryBtnText}>Try Again</Text>
                </Pressable>
                <Pressable style={styles.signOutBtn} onPress={() => void handleLogout()}>
                  <Text style={styles.signOutBtnText}>Sign Out</Text>
                </Pressable>
              </View>
              {!firebaseUser.emailVerified && (
                <Pressable onPress={() => void handleResendVerification()}>
                  <Text style={styles.resendLink}>Resend verification email</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>Loading your family vault...</Text>
            </>
          )}
        </SafeAreaView>
      ) : (
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
          <View style={styles.topHeader}>
            <View style={styles.brandRow}>
              <View style={styles.brandBadge}>
                <Ionicons name="shield-checkmark" size={20} color={COLORS.primary} />
              </View>
              <Text style={styles.brandText}>Aavanam</Text>
            </View>
            <Pressable style={styles.headerAddBtn} onPress={() => openUploadModal()}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.headerAddText}>Add</Text>
            </Pressable>
          </View>

          <View style={styles.mainContent}>
            {activeTab === 'home' && (
              <HomeScreen
                profile={profile}
                members={members}
                documents={documents}
                seedingSample={seedingSample}
                onLoadSampleData={() => void handleLoadSampleData()}
                onOpenUpload={openUploadModal}
                onAddMember={() => setAddMemberOpen(true)}
                onOpenDocumentsTab={openDocumentsTabWithMember}
                onOpenFamilyTab={() => setActiveTab('family')}
                onOpenDocument={(doc) => setViewingDocument(doc)}
              />
            )}
            {activeTab === 'family' && (
              <FamilyScreen
                members={members}
                documents={documents}
                onAddMember={() => setAddMemberOpen(true)}
                onUploadForMember={(memberId) => openUploadModal(memberId)}
                onViewMemberDocuments={openDocumentsTabWithMember}
                onRemoveMember={handleRemoveMember}
              />
            )}
            {activeTab === 'documents' && (
              <DocumentsScreen
                documents={documents}
                members={members}
                selectedMemberId={selectedMemberId}
                onSelectMemberFilter={setSelectedMemberId}
                onOpenUpload={openUploadModal}
                onOpenDocument={(doc) => setViewingDocument(doc)}
              />
            )}
            {activeTab === 'account' && (
              <AccountScreen
                profile={profile}
                members={members}
                documents={documents}
                onUpdateFamilyName={handleUpdateFamilyName}
                onLogout={handleLogout}
              />
            )}
          </View>

          <SafeAreaView style={styles.bottomNavContainer} edges={['bottom']}>
            <View style={styles.bottomNav}>
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    style={styles.navItem}
                    onPress={() => {
                      if (tab.id !== 'documents') setSelectedMemberId(undefined);
                      setActiveTab(tab.id);
                    }}
                  >
                    <Ionicons
                      name={active ? tab.activeIcon : tab.icon}
                      size={22}
                      color={active ? COLORS.primary : COLORS.textMuted}
                    />
                    <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SafeAreaView>

          <AddMemberModal
            visible={addMemberOpen}
            onClose={() => setAddMemberOpen(false)}
            onAdded={handleMemberAdded}
          />

          <UploadDocumentModal
            visible={uploadModalOpen}
            members={members}
            defaultMemberId={uploadDefaultMemberId}
            onClose={() => setUploadModalOpen(false)}
            onUploaded={handleDocumentUploaded}
          />

          <DocumentViewerModal
            document={viewingDocument}
            member={viewingDocument ? memberById.get(viewingDocument.memberId) : undefined}
            onClose={() => setViewingDocument(null)}
            onDelete={handleDeleteDocument}
          />
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '100%',
    maxWidth: 360,
    gap: 14,
  },
  errorCardText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  infoSmall: {
    color: COLORS.primaryDark,
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  resendLink: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorCardActions: {
    flexDirection: 'row',
    gap: 10,
  },
  retryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  signOutBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutBtnText: {
    color: COLORS.text,
    fontWeight: '700',
  },
  topHeader: {
    height: 60,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
  },
  headerAddBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerAddText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  mainContent: {
    flex: 1,
  },
  bottomNavContainer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  bottomNav: {
    height: 62,
    flexDirection: 'row',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  navLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  navLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
});
