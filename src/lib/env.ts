import { z } from 'zod';

const envSchema = z.object({
  VITE_SUPABASE_URL: z.string().url().default('https://helwfwoplgfmwtgxxdkm.supabase.co'),
  VITE_SUPABASE_ANON_KEY: z.string().min(12).default('sb_publishable_763VVzr6ZUkbkF0oiQbFPA_zqOq0Rgv'),
  VITE_DISCORD_INVITE_URL: z.string().url().default('https://discord.gg/j6PA3VUUQj'),
  VITE_DISCORD_GUILD_ID: z.string().min(1).default('1574242007386427494'),
  VITE_GUMROAD_STORE_URL: z.string().url().default('https://andromedafx.gumroad.com'),
  VITE_GUMROAD_PROTON_URL: z.string().url().default('https://andromedafx.gumroad.com/l/proton'),
  VITE_GUMROAD_LIBRARY_URL: z.string().url().default('https://gumroad.com/library'),
});

const parsed = envSchema.safeParse({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL || undefined,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY || undefined,
  VITE_DISCORD_INVITE_URL: import.meta.env.VITE_DISCORD_INVITE_URL || undefined,
  VITE_DISCORD_GUILD_ID: import.meta.env.VITE_DISCORD_GUILD_ID || undefined,
  VITE_GUMROAD_STORE_URL: import.meta.env.VITE_GUMROAD_STORE_URL || undefined,
  VITE_GUMROAD_PROTON_URL: import.meta.env.VITE_GUMROAD_PROTON_URL || undefined,
  VITE_GUMROAD_LIBRARY_URL: import.meta.env.VITE_GUMROAD_LIBRARY_URL || undefined,
});

export const env = parsed.success
  ? parsed.data
  : {
      VITE_SUPABASE_URL: 'https://helwfwoplgfmwtgxxdkm.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_763VVzr6ZUkbkF0oiQbFPA_zqOq0Rgv',
      VITE_DISCORD_INVITE_URL: 'https://discord.gg/j6PA3VUUQj',
      VITE_DISCORD_GUILD_ID: '1574242007386427494',
      VITE_GUMROAD_STORE_URL: 'https://andromedafx.gumroad.com',
      VITE_GUMROAD_PROTON_URL: 'https://andromedafx.gumroad.com/l/proton',
      VITE_GUMROAD_LIBRARY_URL: 'https://gumroad.com/library',
    };
