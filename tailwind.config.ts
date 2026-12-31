import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			fontFamily: {
				'futuristic': ['Orbitron', 'sans-serif'],
				'display': ['Sora', 'Manrope', 'sans-serif'],
				'body': ['Manrope', 'Inter', 'sans-serif'],
			},
			colors: {
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				},
				neon: {
					DEFAULT: 'hsl(var(--neon-purple))',
					foreground: 'hsl(var(--background))'
				},
				ocean: {
					primary: 'hsl(var(--ocean-primary))',
					secondary: 'hsl(var(--ocean-secondary))',
					dark: 'hsl(var(--ocean-dark))',
					surface: 'hsl(var(--ocean-surface))',
					border: 'hsl(var(--ocean-border))'
				}
			},
			backgroundImage: {
				'gradient-primary': 'var(--gradient-primary)',
				'gradient-hero': 'var(--gradient-hero)',
				'gradient-card': 'var(--gradient-card)'
			},
			boxShadow: {
				'glow': 'var(--shadow-glow)',
				'card': 'var(--shadow-card)'
			},
			transitionTimingFunction: {
				'smooth': 'var(--transition-smooth)',
				'spring': 'var(--transition-spring)'
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			keyframes: {
				'psy-drift': {
					'0%': { backgroundPosition: '0% 50%, 100% 50%, 50% 100%, 80% 20%' },
					'50%': { backgroundPosition: '100% 20%, 0% 80%, 20% 0%, 10% 90%' },
					'100%': { backgroundPosition: '0% 50%, 100% 50%, 50% 100%, 80% 20%' }
				},
				'psy-hue': {
					'0%': { filter: 'hue-rotate(0deg)', transform: 'rotate(0deg) scale(1.4)' },
					'100%': { filter: 'hue-rotate(360deg)', transform: 'rotate(360deg) scale(1.4)' }
				},
				'accordion-down': {
					from: {
						height: '0'
					},
					to: {
						height: 'var(--radix-accordion-content-height)'
					}
				},
				'accordion-up': {
					from: {
						height: 'var(--radix-accordion-content-height)'
					},
					to: {
						height: '0'
					}
				},
			'shake': {
				'0%, 100%': { transform: 'rotate(0deg)' },
				'10%, 30%, 50%, 70%, 90%': { transform: 'rotate(-10deg)' },
				'20%, 40%, 60%, 80%': { transform: 'rotate(10deg)' }
			},
			'radio-pulse': {
				'0%, 100%': { opacity: '1', boxShadow: '0 0 20px rgba(249, 115, 22, 0.6)' },
				'50%': { opacity: '0.8', boxShadow: '0 0 5px rgba(249, 115, 22, 0.2)' }
			},
			'icon-pulse': {
				'0%, 100%': { opacity: '0.6', transform: 'scale(1)' },
				'50%': { opacity: '1', transform: 'scale(1.08)' }
			},
			'icon-float': {
				'0%, 100%': { transform: 'translateY(0)' },
				'50%': { transform: 'translateY(-3px)' }
			},
			'icon-glow': {
				'0%, 100%': { filter: 'drop-shadow(0 0 2px hsl(var(--primary)/0.4))' },
				'50%': { filter: 'drop-shadow(0 0 8px hsl(var(--primary)/0.8))' }
			},
			'icon-energize': {
				'0%, 100%': { transform: 'translateY(0) scale(1)', filter: 'drop-shadow(0 0 2px hsl(var(--primary)/0.4))' },
				'50%': { transform: 'translateY(-3px) scale(1.05)', filter: 'drop-shadow(0 0 10px hsl(var(--primary)/0.9))' }
			}
		},
		animation: {
			'psy-drift': 'psy-drift 26s ease-in-out infinite',
			'psy-hue': 'psy-hue 60s linear infinite',
			'accordion-down': 'accordion-down 0.2s ease-out',
			'accordion-up': 'accordion-up 0.2s ease-out',
			'shake': 'shake 0.5s ease-in-out',
			'radio-pulse': 'radio-pulse 2s ease-in-out infinite',
			'icon-pulse': 'icon-pulse 2s ease-in-out infinite',
			'icon-float': 'icon-float 3s ease-in-out infinite',
			'icon-glow': 'icon-glow 2s ease-in-out infinite',
			'icon-energize': 'icon-energize 2.2s ease-in-out infinite'
		}
		}
	},
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
