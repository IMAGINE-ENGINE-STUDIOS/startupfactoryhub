import nvidiaLogo from '@/assets/nvidia-logo.webp.asset.json';

// Investors the feed always offers, besides the ones that are posted.

export interface InvestorFirm {
  id: string;
  name: string;
  description: string;
  logo: string;
  url: string;
  focus: string;
}

export const FIRMS: InvestorFirm[] = [
  {
    id: 'advantary',
    name: 'Advantary Capital Partners',
    description:
      'Investment partner of Startup Factory Hub. Growth and venture capital for founders scaling beyond the MVP stage.',
    logo: '/partners/advantary-logo.jpg',
    url: 'https://share.hsforms.com/1OFBERDqqS6SpeTBrtJW3pg2bo06?utm_source=chatgpt.com',
    focus: 'Venture & Growth',
  },
  {
    id: 'nvidia-inception',
    name: 'NVIDIA Inception',
    description:
      'Global program for AI and data science startups: GPU credits, technical training, go-to-market support and investor introductions.',
    logo: nvidiaLogo.url,
    url: 'https://www.nvidia.com/en-us/startups/',
    focus: 'AI & Deep Tech',
  },
];

export const FEATURED_FUNDS: InvestorFirm[] = [
  { id: 'a16z', name: 'Andreessen Horowitz (a16z)', logo: 'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/feed-media/fund-logos/a16z.png', focus: 'AI · Software · Growth', description: 'Backing founders from pre-seed through growth. Home of a16z Speedrun for early-stage founders.', url: 'https://a16z.com' },
  { id: 'sequoia', name: 'Sequoia Capital', logo: 'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/feed-media/fund-logos/sequoia.png', focus: 'Idea to IPO', description: 'Partnering with founders from idea to IPO. Arc is its company-building program for pre-seed and seed founders.', url: 'https://www.sequoiacap.com' },
  { id: 'pegasus', name: 'Pegasus Tech Ventures', logo: 'https://www.google.com/s2/favicons?domain=pegasustechventures.com&sz=128', focus: 'Global · Deep Tech', description: 'Silicon Valley firm investing globally; host of the Startup World Cup pitch competition.', url: 'https://www.pegasustechventures.com' },
  { id: 'yc', name: 'Y Combinator', logo: 'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/feed-media/fund-logos/y-combinator.png', focus: 'Accelerator · $500K deal', description: 'The original startup accelerator. Standard deal: $500,000 for each batch company.', url: 'https://www.ycombinator.com' },
  { id: 'founders-fund', name: 'Founders Fund', logo: 'https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/feed-media/fund-logos/founders-fund.png', focus: 'Frontier Tech', description: "Backing category-defining technology companies, from SpaceX and Palantir to today's frontier startups.", url: 'https://foundersfund.com' },
];
