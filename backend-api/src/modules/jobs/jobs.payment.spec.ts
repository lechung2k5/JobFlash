import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { JobsService } from './jobs.service.js';

describe('JobsService Payment & Lifecycle', () => {
  const mockRealtime = {
    notifyNearestWorkers: vi.fn(),
    notifyJobCancelled: vi.fn(),
    notifyJobCompleted: vi.fn(),
  } as any;

  it('rejects WALLET job creation when depositBalance is insufficient', async () => {
    const mockPrisma = {
      job: { findFirst: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn(async (cb) =>
        cb({
          userWallet: { findUnique: vi.fn().mockResolvedValue({ depositBalance: 50000 }) },
        }),
      ),
    } as any;

    const service = new JobsService(mockPrisma, mockRealtime);
    await expect(
      service.createJob('req-1', {
        title: 'Test Delivery',
        category: 'van-chuyen',
        paymentMethod: 'WALLET',
        workersNeeded: 1,
        wageType: 'PACKAGE' as any,
        wagePerWorker: 150000,
        latitude: 10.77,
        longitude: 106.7,
        address: 'HCM',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('credits 90% netEarnings to worker depositBalance for WALLET jobs on completion', async () => {
    const upsertWallet = vi.fn().mockResolvedValue({});
    const createDebtLog = vi.fn().mockResolvedValue({});
    const mockPrisma = {
      $transaction: vi.fn(async (cb) =>
        cb({
          jobAssignment: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'assign-1',
              jobId: 'job-1',
              workerId: 'worker-1',
              job: { wagePerWorker: 200000, paymentMethod: 'WALLET' },
              worker: { wallet: { debtBalance: 0, debtLimit: 200000 } },
            }),
            update: vi.fn().mockResolvedValue({}),
            count: vi.fn().mockResolvedValue(0),
          },
          job: { update: vi.fn().mockResolvedValue({}) },
          workerProfile: { updateMany: vi.fn().mockResolvedValue({}) },
          debtLog: { create: createDebtLog },
          userWallet: { upsert: upsertWallet },
        }),
      ),
    } as any;

    const service = new JobsService(mockPrisma, mockRealtime);
    const res = await service.completeAssignment('assign-1', 'https://example.com/proof.jpg');

    expect(res.netCredited).toBe(180000);
    expect(upsertWallet).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { depositBalance: { increment: 180000 } },
      }),
    );
    expect(createDebtLog).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PAID', paymentMethod: 'WALLET' }),
      }),
    );
  });

  it('acquires FOR UPDATE row lock and rejects slower worker with ConflictException when job is full', async () => {
    const executeRaw = vi.fn().mockResolvedValue(1);
    const mockPrisma = {
      $transaction: vi.fn(async (cb) =>
        cb({
          $executeRaw: executeRaw,
          user: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'worker-2',
              status: 'ACTIVE',
              wallet: { depositBalance: 100000 },
              workerProfile: {},
            }),
          },
          job: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'job-1',
              status: 'ONDUTY',
              workersAccepted: 1,
              workersNeeded: 1,
              requester: { id: 'req-1' },
            }),
          },
        }),
      ),
    } as any;

    const service = new JobsService(mockPrisma, mockRealtime);
    await expect(service.acceptJob('job-1', 'worker-2')).rejects.toThrow(ConflictException);
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });

  it('retries completeAssignment on transient Prisma connection error (P1017) and succeeds', async () => {
    let attempts = 0;
    const mockPrisma = {
      $transaction: vi.fn(async (cb) => {
        attempts += 1;
        if (attempts < 3) {
          const err: any = new Error('Server has closed the connection.');
          err.code = 'P1017';
          throw err;
        }
        return cb({
          jobAssignment: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'assign-1',
              jobId: 'job-1',
              workerId: 'worker-1',
              job: { wagePerWorker: 100000, paymentMethod: 'CASH', description: '' },
              worker: { wallet: { debtBalance: 0, debtLimit: 200000 } },
            }),
            update: vi.fn().mockResolvedValue({}),
            count: vi.fn().mockResolvedValue(0),
          },
          job: { update: vi.fn().mockResolvedValue({}) },
          workerProfile: { updateMany: vi.fn().mockResolvedValue({}) },
          debtLog: { create: vi.fn().mockResolvedValue({}) },
          userWallet: { upsert: vi.fn().mockResolvedValue({}) },
        });
      }),
    } as any;

    const service = new JobsService(mockPrisma, mockRealtime);
    const res = await service.completeAssignment('assign-1', 'https://example.com/proof.jpg', true);

    expect(attempts).toBe(3);
    expect(res.success).toBe(true);
  });
});
