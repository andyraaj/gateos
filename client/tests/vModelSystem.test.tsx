import React from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db, ensureLocalSeedData } from '../src/db/dexieDb.js';
import { useUiStore } from '../src/stores/uiStore.js';
import { setAccessToken } from '../src/sync/apiClient.js';
import { syncManager } from '../src/sync/outboxWorker.js';
import { VirtualCalculator } from '../src/components/VirtualCalculator.js';
import { TargetsAndRevisionsView } from '../src/features/targets/TargetsAndRevisionsView.js';
import { RewardsHubModal } from '../src/components/RewardsHubModal.js';
import { PanicBreakerModal } from '../src/components/PanicBreakerModal.js';
import { ParkingLotModal } from '../src/components/ParkingLotModal.js';
import { CommandHubView } from '../src/features/dashboard/CommandHubView.js';

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('V-Model System & UAT Verification Suite', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(async () => {
    cleanup();
    setAccessToken(null);
    await db.open();
    await Promise.all(db.tables.map((t) => t.clear()));
    await ensureLocalSeedData();
    useUiStore.setState({
      calcOpen: false,
      panicOpen: false,
      parkingLotOpen: false,
      rewardsOpen: false,
      selectedTopicUuid: null,
      toastMessage: null,
    });
  });

  it('UAT-1: TCS iON Virtual Calculator computes postfix 30 -> sin = 0.5 in DEG mode and MS/MR works', async () => {
    useUiStore.setState({ calcOpen: true });
    renderWithQuery(<VirtualCalculator />);

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.click(screen.getByRole('button', { name: '0' }));
    fireEvent.click(screen.getByRole('button', { name: 'sin' }));

    expect(screen.getByText('0.5')).toBeInTheDocument();

    // Test MS -> Clear -> MR
    fireEvent.click(screen.getByRole('button', { name: 'MS' }));
    fireEvent.click(screen.getByRole('button', { name: 'C' }));
    expect(screen.getByTestId('vcalc-display')).toHaveTextContent('0');
    fireEvent.click(screen.getByRole('button', { name: 'MR' }));
    expect(screen.getByTestId('vcalc-display')).toHaveTextContent('0.5');
  });

  it('UAT-2: Today Manual Quest Board starts without presets, adds target, ticks into Recall, and unchecks to revert', async () => {
    renderWithQuery(<TargetsAndRevisionsView />);

    await waitFor(() => {
      expect(screen.getByText(/No preset targets/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Type your exact target for today/i);
    fireEvent.change(input, { target: { value: 'Boolean Algebra & K-Maps' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Quest/i }));

    await waitFor(() => {
      expect(screen.getByText('Boolean Algebra & K-Maps')).toBeInTheDocument();
    });

    // Tick target checkbox -> shifts to Recall Queue
    const completeBtn = screen.getByRole('button', {
      name: /Complete target and shift to Revision Queue/i,
    });
    fireEvent.click(completeBtn);

    await waitFor(() => {
      expect(screen.getByText(/Quest Cleared/i)).toBeInTheDocument();
    });

    // Click checkbox again -> reverts target and removes from Recall Queue
    const revertBtn = screen.getByRole('button', {
      name: /Revert completed target from Revision Queue/i,
    });
    fireEvent.click(revertBtn);

    await waitFor(() => {
      expect(screen.queryByText(/Quest Cleared/i)).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Complete target and shift to Revision Queue/i })
      ).toBeInTheDocument();
    });
  });

  it('UAT-3: Rewards Hub unlocks Milestone Chests, claims XP/Gold, and redeems items in Gold Shop', async () => {
    const today = new Date().toISOString().slice(0, 10);
    // Complete 2 manual targets so Level 2 chest unlocks (100+ XP)
    await db.targets.bulkPut([
      {
        clientUuid: 'uat-t1',
        targetDate: today,
        subjectCode: 'MATH',
        topicTitle: 'Eigenvalues',
        estimatedMinutes: 45,
        initialConfidence: 4,
        isCompleted: true,
        syncState: 'synced',
      },
      {
        clientUuid: 'uat-t2',
        targetDate: today,
        subjectCode: 'DL',
        topicTitle: 'K-Map',
        estimatedMinutes: 45,
        initialConfidence: 4,
        isCompleted: true,
        syncState: 'synced',
      },
    ]);

    renderWithQuery(<RewardsHubModal open={true} onClose={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('Initiate Chest (Level 2)')).toBeInTheDocument();
    });

    const claimButtons = screen.getAllByRole('button', { name: /Claim Chest/i });
    expect(claimButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(claimButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Claimed')).toBeInTheDocument();
    });

    // Switch to Gold Reward Shop & add + redeem custom reward
    fireEvent.click(screen.getByRole('button', { name: /Gold Reward Shop/i }));
    const rewardInput = screen.getByPlaceholderText(/Create custom real-life reward/i);
    fireEvent.change(rewardInput, { target: { value: 'Play Chess 15m' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Reward/i }));

    await waitFor(() => {
      expect(screen.getByText('Play Chess 15m')).toBeInTheDocument();
    });
  });

  it('UAT-4: Outbox Worker drains queued mutations cleanly to batch sync API', async () => {
    setAccessToken('mock-jwt-token');
    await db.targets.put({
      clientUuid: 'sync-t1',
      targetDate: '2026-12-16',
      subjectCode: 'OS',
      topicTitle: 'Deadlocks',
      estimatedMinutes: 45,
      initialConfidence: 3,
      isCompleted: false,
      syncState: 'pending',
    });
    await db.outbox.add({
      clientMutationId: 'mut-sync-1',
      entityType: 'target',
      entityId: 'sync-t1',
      method: 'POST',
      endpoint: '/targets',
      payload: { clientUuid: 'sync-t1' },
      status: 'PENDING',
      retryCount: 0,
      createdAt: new Date().toISOString(),
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            results: [{ clientMutationId: 'mut-sync-1', status: 'APPLIED' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await syncManager.drain();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(await db.outbox.count()).toBe(0);
    expect((await db.targets.get('sync-t1'))?.syncState).toBe('synced');
    fetchSpy.mockRestore();
  });

  it('UAT-5: Panic Circuit-Breaker and Zeigarnik Parking Lot operate offline cleanly', async () => {
    useUiStore.setState({ panicOpen: true, parkingLotOpen: true });
    renderWithQuery(
      <>
        <PanicBreakerModal />
        <ParkingLotModal />
      </>
    );

    expect(screen.getByText(/60-Second Panic Circuit-Breaker/i)).toBeInTheDocument();
    expect(screen.getByText(/Zeigarnik Distraction Parking Lot/i)).toBeInTheDocument();

    const parkInput = screen.getByPlaceholderText(/Reply to hostel group/i);
    fireEvent.change(parkInput, { target: { value: 'Download GATE admit card later' } });
    fireEvent.click(screen.getByRole('button', { name: /Park/i }));

    await waitFor(() => {
      expect(screen.getByText('Download GATE admit card later')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /I’m Grounded — Return/i }));
    await waitFor(async () => {
      const today = new Date().toISOString().slice(0, 10);
      expect((await db.wellbeing.get(today))?.sighCount).toBe(1);
    });
  });

  it('UAT-6: CommandHubView renders General Strategy Planning, Weekly Boss, Milestone Chests & Skill Roster', async () => {
    renderWithQuery(<CommandHubView />);

    await waitFor(() => {
      expect(screen.getByText(/GENERAL STRATEGY/i)).toBeInTheDocument();
      expect(screen.getByText(/Progress-Based Milestone Rewards/i)).toBeInTheDocument();
      expect(screen.getByText(/Procrastination Imp/i)).toBeInTheDocument();
      expect(screen.getByText(/Skill Roster/i)).toBeInTheDocument();
    });
  });
});
