import { create } from 'zustand';

export type NavTab =
  | 'command'
  | 'targets'
  | 'syllabus'
  | 'pyqs'
  | 'mocks'
  | 'wellbeing';

export interface ConflictNotice {
  clientMutationId: string;
  entityType: string;
  entityId: string;
  localPayload: Record<string, unknown>;
  serverDoc: Record<string, unknown>;
}

interface UiState {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  calcOpen: boolean;
  setCalcOpen: (open: boolean) => void;
  panicOpen: boolean;
  setPanicOpen: (open: boolean) => void;
  parkingLotOpen: boolean;
  setParkingLotOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  rewardsOpen: boolean;
  setRewardsOpen: (open: boolean) => void;
  selectedTopicUuid: string | null;
  setSelectedTopicUuid: (uuid: string | null) => void;
  activeTargetTitle: string | null;
  setActiveTargetTitle: (title: string | null) => void;
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
  pendingOutboxCount: number;
  setPendingOutboxCount: (count: number) => void;
  isSyncing: boolean;
  setIsSyncing: (syncing: boolean) => void;
  conflictNotice: ConflictNotice | null;
  setConflictNotice: (c: ConflictNotice | null) => void;
  toastMessage: { text: string; type: 'info' | 'success' | 'warning' | 'error' } | null;
  showToast: (text: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeTab: 'command',
  setActiveTab: (activeTab) => set({ activeTab }),
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  calcOpen: false,
  setCalcOpen: (calcOpen) => set({ calcOpen }),
  panicOpen: false,
  setPanicOpen: (panicOpen) => set({ panicOpen }),
  parkingLotOpen: false,
  setParkingLotOpen: (parkingLotOpen) => set({ parkingLotOpen }),
  authModalOpen: false,
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  rewardsOpen: false,
  setRewardsOpen: (rewardsOpen) => set({ rewardsOpen }),
  selectedTopicUuid: null,
  setSelectedTopicUuid: (selectedTopicUuid) => set({ selectedTopicUuid }),
  activeTargetTitle: null,
  setActiveTargetTitle: (activeTargetTitle) => set({ activeTargetTitle }),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  setIsOnline: (isOnline) => set({ isOnline }),
  pendingOutboxCount: 0,
  setPendingOutboxCount: (pendingOutboxCount) => set({ pendingOutboxCount }),
  isSyncing: false,
  setIsSyncing: (isSyncing) => set({ isSyncing }),
  conflictNotice: null,
  setConflictNotice: (conflictNotice) => set({ conflictNotice }),
  toastMessage: null,
  showToast: (text, type = 'info') => {
    set({ toastMessage: { text, type } });
    setTimeout(() => {
      set((s) => (s.toastMessage?.text === text ? { toastMessage: null } : s));
    }, 4000);
  },
}));
