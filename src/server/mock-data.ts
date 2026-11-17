import { FileType, type FileSystemItem } from "~/types/explorer";

/**
 * Initial tree following a standard Linux filesystem hierarchy (FHS).
 * The primary playground is /home/clouduser.
 */
export const createInitialData = (): FileSystemItem[] => [
	// --- ROOT (/) ---
	{
		id: "root",
		parentId: null,
		name: "/",
		type: FileType.FOLDER,
		updatedAt: new Date().toISOString(),
	},

	// --- TOP LEVEL DIRECTORIES ---
	{
		id: "bin",
		parentId: "root",
		name: "bin",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "boot",
		parentId: "root",
		name: "boot",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "dev",
		parentId: "root",
		name: "dev",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T00:00:00Z",
	},
	{
		id: "etc",
		parentId: "root",
		name: "etc",
		type: FileType.FOLDER,
		updatedAt: "2024-03-20T10:00:00Z",
	},
	{
		id: "home",
		parentId: "root",
		name: "home",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "lib",
		parentId: "root",
		name: "lib",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "opt",
		parentId: "root",
		name: "opt",
		type: FileType.FOLDER,
		updatedAt: "2024-02-15T09:00:00Z",
	},
	{
		id: "proc",
		parentId: "root",
		name: "proc",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T15:00:00Z",
	},
	{
		id: "root_user",
		parentId: "root",
		name: "root",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "run",
		parentId: "root",
		name: "run",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T12:00:00Z",
	},
	{
		id: "tmp",
		parentId: "root",
		name: "tmp",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T16:45:00Z",
	},
	{
		id: "usr",
		parentId: "root",
		name: "usr",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "var",
		parentId: "root",
		name: "var",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},

	// --- /etc Contents ---
	{
		id: "etc_fstab",
		parentId: "etc",
		name: "fstab",
		type: FileType.TEXT,
		size: 450,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "etc_hosts",
		parentId: "etc",
		name: "hosts",
		type: FileType.TEXT,
		size: 120,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "etc_passwd",
		parentId: "etc",
		name: "passwd",
		type: FileType.TEXT,
		size: 2400,
		updatedAt: "2024-03-21T10:00:00Z",
	},

	// --- /var Contents ---
	{
		id: "var_log",
		parentId: "var",
		name: "log",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T16:00:00Z",
	},
	{
		id: "syslog",
		parentId: "var_log",
		name: "syslog",
		type: FileType.TEXT,
		size: 1024 * 500,
		updatedAt: "2024-03-21T16:50:00Z",
	},
	{
		id: "auth_log",
		parentId: "var_log",
		name: "auth.log",
		type: FileType.TEXT,
		size: 1024 * 25,
		updatedAt: "2024-03-21T15:30:00Z",
	},

	// --- /home/clouduser (THE MAIN HUB) ---
	{
		id: "active_user",
		parentId: "home",
		name: "clouduser",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T10:00:00Z",
	},

	// Standard XDG folders in /home/clouduser
	{
		id: "user_desktop",
		parentId: "active_user",
		name: "Desktop",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T08:00:00Z",
	},
	{
		id: "user_docs",
		parentId: "active_user",
		name: "Documents",
		type: FileType.FOLDER,
		updatedAt: "2024-03-20T14:15:00Z",
	},
	{
		id: "user_downloads",
		parentId: "active_user",
		name: "Downloads",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T11:05:00Z",
	},
	{
		id: "user_music",
		parentId: "active_user",
		name: "Music",
		type: FileType.FOLDER,
		updatedAt: "2024-01-20T20:00:00Z",
	},
	{
		id: "user_pics",
		parentId: "active_user",
		name: "Pictures",
		type: FileType.FOLDER,
		updatedAt: "2024-03-19T18:45:00Z",
	},
	{
		id: "user_videos",
		parentId: "active_user",
		name: "Videos",
		type: FileType.FOLDER,
		updatedAt: "2024-03-12T15:00:00Z",
	},

	// Additional Linux-style folders
	{
		id: "user_config",
		parentId: "active_user",
		name: ".config",
		type: FileType.FOLDER,
		updatedAt: "2024-03-21T12:00:00Z",
	},
	{
		id: "user_ssh",
		parentId: "active_user",
		name: ".ssh",
		type: FileType.FOLDER,
		updatedAt: "2024-03-15T10:00:00Z",
	},
	{
		id: "user_local",
		parentId: "active_user",
		name: ".local",
		type: FileType.FOLDER,
		updatedAt: "2024-01-01T00:00:00Z",
	},
	{
		id: "user_projects",
		parentId: "active_user",
		name: "projects",
		type: FileType.FOLDER,
		updatedAt: "2024-03-18T13:30:00Z",
	},

	// Core config files
	{
		id: "bashrc",
		parentId: "active_user",
		name: ".bashrc",
		type: FileType.CODE,
		size: 3500,
		updatedAt: "2024-03-21T10:00:00Z",
		content: 'alias ll="ls -la"\nexport PATH=$PATH:~/scripts',
	},
	{
		id: "welcome_md",
		parentId: "active_user",
		name: "README.md",
		type: FileType.TEXT,
		size: 1200,
		updatedAt: "2024-03-21T10:00:00Z",
		content: "# Welcome to CloudExplorer\nThis is a Linux-style environment.",
	},
	{
		id: "package_json",
		parentId: "active_user",
		name: "package.json",
		type: FileType.CODE,
		size: 850,
		updatedAt: "2024-03-21T10:05:00Z",
	},

	// Dummy log files
	...Array.from({ length: 10 }, (_, i) => ({
		id: `home_item_${i}`,
		parentId: "active_user",
		name: `log_${String(i + 1).padStart(2, "0")}.${i % 2 === 0 ? "txt" : "json"}`,
		type: i % 2 === 0 ? FileType.TEXT : FileType.CODE,
		size: Math.floor(Math.random() * 5000),
		updatedAt: new Date(Date.now() - Math.random() * 10_000_000).toISOString(),
	})),
];

export const DEMO_DATA: FileSystemItem[] = [
	{
		id: "demo_1",
		parentId: "user_projects",
		name: "cloud-explorer-v1",
		type: FileType.FOLDER,
		updatedAt: "",
	},
	{
		id: "demo_2",
		parentId: "user_projects",
		name: "python-scraper",
		type: FileType.FOLDER,
		updatedAt: "",
	},
];

export const DEFAULT_PINNED_IDS = [
	"user_desktop",
	"user_downloads",
	"user_docs",
];
