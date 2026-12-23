import type { LucideIcon } from "@lucide/solid";
import {
	Activity,
	Cpu,
	HardDrive,
	Info,
	Server,
	ShieldCheck,
	Zap,
} from "@lucide/solid";
import type { JSX } from "@solidjs/web";
import { dynamicComponent, For, Show } from "solid-js";
import { version } from "../../../package.json";
import { createSystemStats } from "~/primitives/create-system-stats";

interface StatCardProps {
	icon: LucideIcon;
	label: string;
	value: string;
	subValue?: string;
	tone: { bg: string; text: string; bar: string };
	progress?: number;
}

function StatCard(props: StatCardProps) {
	const Icon = dynamicComponent(() => props.icon);
	return (
		<div
			data-component="StatCard"
			class="rounded-xl border border-base-border bg-main p-5 shadow-xs transition-shadow hover:shadow-md"
		>
			<div class="mb-4 flex items-center gap-4">
				<div class={`rounded-lg p-3 ${props.tone.bg} ${props.tone.text}`}>
					<Icon class="h-6 w-6" />
				</div>
				<div>
					<div class="text-xs font-medium tracking-wider text-secondary uppercase">
						{props.label}
					</div>
					<div class="font-mono text-2xl font-bold text-primary tabular-nums">
						{props.value}
					</div>
				</div>
			</div>
			<Show when={props.progress !== undefined}>
				<div class="mb-2 h-2 w-full overflow-hidden rounded-full bg-base-border">
					<div
						class={`h-2 rounded-full transition-all duration-1000 ease-out ${props.tone.bar}`}
						style={{ width: `${Math.min(100, props.progress ?? 0)}%` }}
					/>
				</div>
			</Show>
			<Show when={props.subValue}>
				<div class="text-xs text-secondary">{props.subValue}</div>
			</Show>
		</div>
	);
}

function InfoRow(props: { label: string; children: JSX.Element }) {
	return (
		<div class="flex justify-between gap-4">
			<span class="text-secondary">{props.label}</span>
			{props.children}
		</div>
	);
}

export default function SystemDashboard() {
	const stats = createSystemStats();
	const storagePercent = () => {
		const { used, total } = stats().storage;
		return total > 0 ? (used / total) * 100 : 0;
	};

	const cards = (): StatCardProps[] => [
		{
			icon: Cpu,
			label: "CPU Usage",
			value: `${Math.round(stats().cpu)}%`,
			subValue: "Node.js host multi-core CPU",
			tone: { bg: "bg-blue-500/15", text: "text-blue-500", bar: "bg-blue-500" },
			progress: stats().cpu,
		},
		{
			icon: Zap,
			label: "Memory (RAM)",
			value: `${Math.round(stats().ram)}%`,
			subValue: "System host memory utilization",
			tone: {
				bg: "bg-purple-500/15",
				text: "text-purple-500",
				bar: "bg-purple-500",
			},
			progress: stats().ram,
		},
		{
			icon: HardDrive,
			label: "Disk Storage",
			value: `${Math.round(storagePercent())}%`,
			subValue: `${stats().storage.used} GB used of ${stats().storage.total} GB`,
			tone: {
				bg: "bg-emerald-500/15",
				text: "text-emerald-500",
				bar: "bg-emerald-500",
			},
			progress: storagePercent(),
		},
	];

	return (
		<div
			data-component="SystemDashboard"
			class="flex-1 animate-in custom-scrollbar overflow-y-auto bg-app p-4 duration-300 fade-in md:p-8"
		>
			<div class="mx-auto max-w-5xl">
				<div class="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-8">
					<div class="flex items-center gap-3">
						<Activity class="h-7 w-7 text-accent sm:h-8 sm:w-8" />
						<h1 class="text-2xl font-bold text-primary sm:text-3xl">
							System Performance
						</h1>
					</div>
					<div class="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-600">
						<Server class="h-3.5 w-3.5 animate-pulse text-emerald-500" />
						<span>Backend: {stats().backend}</span>
					</div>
				</div>

				<div class="mb-6 grid grid-cols-1 gap-4 sm:mb-8 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
					<For each={cards()} keyed={false}>
						{(card) => (
							<StatCard
								icon={card().icon}
								label={card().label}
								value={card().value}
								subValue={card().subValue}
								tone={card().tone}
								progress={card().progress}
							/>
						)}
					</For>
				</div>

				<div class="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
					<div class="rounded-xl border border-base-border bg-main p-5 shadow-xs sm:p-6">
						<div class="mb-4 flex items-center gap-2 border-b border-base-border pb-2.5">
							<Info class="h-5 w-5 text-accent" />
							<h2 class="font-semibold text-primary">Device & Server Specs</h2>
						</div>
						<div class="space-y-3.5 text-xs sm:text-sm">
							<InfoRow label="Host OS">
								<span class="text-right font-medium text-primary">
									{stats().os}
								</span>
							</InfoRow>
							<InfoRow label="Backend Framework">
								<span class="rounded bg-accent/10 px-2 py-0.5 font-mono text-xs font-medium text-accent">
									SolidJS 2
								</span>
							</InfoRow>
							<InfoRow label="Runtime">
								<span class="font-medium text-primary">
									{stats().nodeVersion
										? `Node.js ${stats().nodeVersion}`
										: "Node.js LTS"}
								</span>
							</InfoRow>
							<InfoRow label="Server Port">
								<span class="font-mono font-medium text-primary">
									{stats().port ?? "--"}
								</span>
							</InfoRow>
						</div>
					</div>

					<div class="rounded-xl border border-base-border bg-main p-5 shadow-xs sm:p-6">
						<div class="mb-4 flex items-center gap-2 border-b border-base-border pb-2.5">
							<ShieldCheck class="h-5 w-5 text-emerald-500" />
							<h2 class="font-semibold text-primary">Service Status</h2>
						</div>
						<div class="space-y-3.5 text-xs sm:text-sm">
							<InfoRow label="Server Functions">
								<span class="flex items-center gap-1.5 font-medium text-emerald-500">
									<span class="inline-block h-2 w-2 animate-ping rounded-full bg-emerald-500" />
									Connected (RPC)
								</span>
							</InfoRow>
							<InfoRow label="App Version">
								<span class="font-medium text-primary">{version}</span>
							</InfoRow>
							<InfoRow label="Server Uptime">
								<span class="font-medium text-primary">{stats().uptime}</span>
							</InfoRow>
							<InfoRow label="Architecture">
								<span class="font-medium text-primary">
									SolidJS 2 SSR + Nitro
								</span>
							</InfoRow>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
