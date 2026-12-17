import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { FileText, Home, Plus, User as UserIcon, Users } from 'lucide-react';
import { auth, completeMobileRedirectSignIn, logOut } from './lib/firebase';
import {
  fetchFamilyVault,
  getOrCreateFamilyProfile,
  removeFamilyMember,
  removeVaultDocument,
  saveFamilyName,
  seedStarterSampleVault,
} from './services/vaultApi';
import { AavanamLogo } from './components/AavanamLogo';
import { AuthView } from './components/AuthView';
import { HomeDashboard } from './components/HomeDashboard';
import { FamilyView } from './components/FamilyView';
import { DocumentsView } from './components/DocumentsView';
import { ProfileView } from './components/ProfileView';
import { UploadDocumentModal } from './components/UploadDocumentModal';
import { AddMemberModal } from './components/AddMemberModal';
import { DocumentViewerModal } from './components/DocumentViewerModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'family', label: 'Family', icon: Users },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'profile', label: 'Account', icon: UserIcon },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loadingVault, setLoadingVault] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);
  const [vaultError, setVaultError] = useState(null);
  const [authRedirectError, setAuthRedirectError] = useState('');

  const [activeTab, setActiveTab] = useState('home');
  const [memberFilterForDocs, setMemberFilterForDocs] = useState(undefined);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadDefaultMemberId, setUploadDefaultMemberId] = useState(undefined);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [viewingDocument, setViewingDocument] = useState(null);

  const activeUidRef = useRef(null);

  const loadUserVault = async (user) => {
    setVaultError(null);
    setLoadingVault(true);
    try {
      await user.getIdToken();
      if (activeUidRef.current !== user.uid || auth.currentUser?.uid !== user.uid) {
        return;
      }
      const userProfile = await getOrCreateFamilyProfile(user);
      if (activeUidRef.current !== user.uid || auth.currentUser?.uid !== user.uid) {
        return;
      }
      setProfile(userProfile);
      const vault = await fetchFamilyVault(user.uid);
      if (activeUidRef.current !== user.uid || auth.currentUser?.uid !== user.uid) {
        return;
      }
      setMembers(vault.members);
      setDocuments(vault.documents);
    } catch (err) {
      if (activeUidRef.current !== user.uid || !auth.currentUser) {
        return;
      }
      console.error('Failed to load family vault:', err);
      setVaultError('Unable to load your family vault. Please check your connection and try again.');
    } finally {
      if (activeUidRef.current === user.uid) {
        setLoadingVault(false);
      }
    }
  };

  useEffect(() => {
    void completeMobileRedirectSignIn().then((errMsg) => {
      if (errMsg) setAuthRedirectError(errMsg);
    });
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      activeUidRef.current = user ? user.uid : null;
      setFirebaseUser(user);
      setAuthReady(true);
      setVaultError(null);

      if (!user) {
        setProfile(null);
        setMembers([]);
        setDocuments([]);
        setLoadingVault(false);
        return;
      }

      setAuthRedirectError('');
      await loadUserVault(user);
    });

    return () => {
      activeUidRef.current = null;
      unsubscribe();
    };
  }, []);

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members],
  );

  const handleLogout = async () => {
    await logOut();
    setViewingDocument(null);
    setUploadModalOpen(false);
    setAddMemberOpen(false);
    setActiveTab('home');
  };

  const handleLoadSampleData = async () => {
    if (!firebaseUser) return;
    setSeedingSample(true);
    try {
      const seeded = await seedStarterSampleVault(firebaseUser.uid);
      setMembers(seeded.members);
      setDocuments(seeded.documents);
    } finally {
      setSeedingSample(false);
    }
  };

  const handleDocumentUploaded = (newDoc) => {
    setDocuments((prev) => [newDoc, ...prev]);
  };

  const handleDeleteDocument = async (doc) => {
    if (!firebaseUser) return;
    await removeVaultDocument(firebaseUser.uid, doc);
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    if (viewingDocument?.id === doc.id) {
      setViewingDocument(null);
    }
  };

  const handleMemberAdded = (member) => {
    setMembers((prev) => [...prev, member]);
  };

  const handleRemoveMember = async (memberId) => {
    if (!firebaseUser) return;
    const memberDocs = documents.filter((d) => d.memberId === memberId);
    await removeFamilyMember(firebaseUser.uid, memberId, memberDocs);
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    setDocuments((prev) => prev.filter((d) => d.memberId !== memberId));
  };

  const handleUpdateFamilyName = async (newName) => {
    if (!firebaseUser) return;
    const updated = await saveFamilyName(firebaseUser.uid, newName);
    setProfile((prev) => (prev ? { ...prev, familyName: updated } : prev));
  };

  const openUploadModal = (defaultMemberId) => {
    setUploadDefaultMemberId(defaultMemberId);
    setUploadModalOpen(true);
  };

  const openDocumentsWithMember = (memberId) => {
    setMemberFilterForDocs(memberId);
    setActiveTab('documents');
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#F5F8FD] flex items-center justify-center">
        <div className="text-base font-semibold text-slate-600">Opening Aavanam...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthView initialError={authRedirectError} />;
  }

  if (loadingVault || !profile) {
    return (
      <div className="min-h-dvh bg-[#F5F8FD] flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-8 text-center space-y-4 max-w-sm w-full">
          {vaultError ? (
            <>
              <p className="text-base font-semibold text-red-700">{vaultError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadUserVault(firebaseUser)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold"
                >
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <p className="text-base font-semibold text-slate-600">Loading your family vault...</p>
          )}
        </div>
      </div>
    );
  }

  const pageTitle =
    activeTab === 'home'
      ? 'Home'
      : activeTab === 'family'
      ? 'Family Members'
      : activeTab === 'documents'
      ? 'All Documents'
      : 'Account';

  return (
    <div className="min-h-dvh bg-[#F5F8FD] text-slate-800 flex flex-col md:flex-row">
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200/70 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100">
          <AavanamLogo size={34} />
          <span className="text-xl font-display font-extrabold text-slate-800 whitespace-nowrap shrink-0">
            Aavanam
          </span>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 px-3 py-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id !== 'documents') setMemberFilterForDocs(undefined);
                  setActiveTab(item.id);
                }}
                className={`w-full min-h-[48px] px-4 py-2.5 rounded-2xl text-base font-semibold flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1E40AF]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${active ? 'text-[#2563EB]' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <button
            type="button"
            onClick={() => openUploadModal()}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            Add Document
          </button>
          <div className="px-1">
            <p className="text-sm font-bold text-slate-800 truncate">{profile.familyName}</p>
            <p className="text-xs text-slate-500 truncate">{profile.email}</p>
          </div>
        </div>
      </aside>

      <div className="flex-1 md:pl-64 flex flex-col min-h-dvh">
        <header className="md:hidden sticky top-0 z-30 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200/70">
          <div className="h-[56px] px-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AavanamLogo size={30} className="shrink-0" />
              <span className="text-lg font-display font-extrabold text-slate-800 whitespace-nowrap truncate">
                Aavanam
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={() => openUploadModal()}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </div>
        </header>

        <header className="hidden md:flex sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/70 px-8 items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-base font-medium text-slate-500 whitespace-nowrap shrink-0">
              {profile.familyName}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="text-base font-display font-bold text-slate-800 whitespace-nowrap shrink-0">
              {pageTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={() => openUploadModal()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Document
          </button>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 sm:px-6 lg:px-8 pb-28 md:pb-12">
          {activeTab === 'home' && (
            <HomeDashboard
              profile={profile}
              members={members}
              documents={documents}
              seedingSample={seedingSample}
              onLoadSampleData={handleLoadSampleData}
              onOpenUpload={() => openUploadModal()}
              onAddMember={() => setAddMemberOpen(true)}
              onOpenDocumentsTab={openDocumentsWithMember}
              onOpenFamilyTab={() => setActiveTab('family')}
              onOpenDocument={(doc) => setViewingDocument(doc)}
            />
          )}

          {activeTab === 'family' && (
            <FamilyView
              members={members}
              documents={documents}
              onAddMember={() => setAddMemberOpen(true)}
              onUploadForMember={(memberId) => openUploadModal(memberId)}
              onViewMemberDocuments={openDocumentsWithMember}
              onRemoveMember={handleRemoveMember}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsView
              documents={documents}
              members={members}
              initialMemberFilter={memberFilterForDocs}
              onClearInitialMemberFilter={() => setMemberFilterForDocs(undefined)}
              onOpenUpload={(defaultMemberId) => openUploadModal(defaultMemberId)}
              onOpenDocument={(doc) => setViewingDocument(doc)}
              onDeleteDocument={handleDeleteDocument}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              members={members}
              documents={documents}
              onUpdateFamilyName={handleUpdateFamilyName}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe"
      >
        <div className="grid grid-cols-4 h-[62px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id !== 'documents') setMemberFilterForDocs(undefined);
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active ? 'text-[#1E40AF]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${active ? 'text-[#2563EB] stroke-[2.25]' : 'text-slate-400'}`}
                />
                <span className={`text-xs leading-none ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <UploadDocumentModal
        isOpen={uploadModalOpen}
        ownerId={firebaseUser.uid}
        members={members}
        defaultMemberId={uploadDefaultMemberId}
        onClose={() => setUploadModalOpen(false)}
        onUploaded={handleDocumentUploaded}
      />

      <AddMemberModal
        isOpen={addMemberOpen}
        ownerId={firebaseUser.uid}
        onClose={() => setAddMemberOpen(false)}
        onAdded={handleMemberAdded}
      />

      <DocumentViewerModal
        document={viewingDocument}
        member={viewingDocument ? memberById.get(viewingDocument.memberId) : undefined}
        onClose={() => setViewingDocument(null)}
        onDelete={handleDeleteDocument}
      />

      <OfflineIndicator />
    </div>
  );
}
