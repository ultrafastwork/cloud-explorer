"use server";

// Host telemetry RPC — replacement for the former Hono `/api/system/stats` route.

import { statfs } from "node:fs/promises";
import os from "node:os";
import { getRequestEvent, markSafeError } from "@solidjs/web";
import type { SystemStats } from "~/types/explorer";
import { requireAuth } from "./auth";
import { ROOT_DIR } from "./fs/config";

const formatUptime = (seconds: number): string => {
	const days = Math.floor(seconds / (3600 * 24));
	const hours = Math.floor((seconds % (3600 * 24)) / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	if (days > 0) return `${days} days, ${hours} hours`;
	if (hours > 0) return `${hours} hours, ${minutes} minutes`;
	return `${minutes} minutes`;
};

type CpuTimes = { busy: number; total: number };

const readCpuTimes = (): CpuTimes => {
	let busy = 0;
	let total = 0;
	for (const cpu of os.cpus()) {
		const { user, nice, sys, irq, idle } = cpu.times;
		busy += user + nice + sys + irq;
		total += user + nice + sys + irq + idle;
	}
	return { busy, total };
};

// CPU usage is the busy share between two samples (consecutive polls), not since boot.
let lastCpuSample: CpuTimes | null = null;

const getCpuUsage = (): number => {
	const sample = readCpuTimes();
	const previous = lastCpuSample;
	lastCpuSample = sample;
	const busy = previous ? sample.busy - previous.busy : sample.busy;
	const total = previous ? sample.total - previous.total : sample.total;
	if (total <= 0) return 0;
	return Math.min(100, Math.max(0, Math.round((busy / total) * 100)));
};

const requestPort = (): string | undefined => {
	const url = getRequestEvent()?.request.url;
	if (!url) return process.env.PORT;
	const { port, protocol } = new URL(url);
	return port || (protocol === "https:" ? "443" : "80");
};

const gb = (bytes: number) => Number((bytes / 1024 ** 3).toFixed(1));

/** Disk usage of the volume holding the explorer root. */
const getDiskUsage = async (): Promise<SystemStats["storage"]> => {
	try {
		const { blocks, bsize, bavail } = await statfs(ROOT_DIR);
		const total = blocks * bsize;
		return { used: gb(total - bavail * bsize), total: gb(total) };
	} catch {
		return { used: 0, total: 0 };
	}
};

export async function getSystemStats(): Promise<SystemStats> {
	await requireAuth().catch((error: Error) => {
		throw markSafeError(new Error(error.message));
	});
	const totalMem = os.totalmem();
	const usedMem = totalMem - os.freemem();

	return {
		cpu: getCpuUsage(),
		ram: Math.round((usedMem / totalMem) * 100),
		uptime: formatUptime(os.uptime()),
		os: `${os.type()} ${os.release()} (${os.arch()})`,
		storage: await getDiskUsage(),
		backend: "SolidJS 2 (Nitro)",
		nodeVersion: process.version,
		port: requestPort(),
		memoryUsageMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
	};
}
