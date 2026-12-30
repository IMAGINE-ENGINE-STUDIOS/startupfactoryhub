/** The help texts of /guidelines, by part of the platform. The page and its search read this list. */
export type GuideBlock =
  | { kind: "text"; text: string }
  | { kind: "steps"; items: string[] }
  | { kind: "list"; items: { term?: string; text: string }[] }
  | { kind: "keys"; items: { label: string; keys?: string[]; note?: string }[] }
  | { kind: "chips"; label?: string; items: string[] };

export interface Guide {
  title: string;
  lead: string;
  topics: { title: string; blocks: GuideBlock[] }[];
  tip?: string;
}

export interface GuidePart {
  id: string;
  title: string;
  guides: Guide[];
}

export const GUIDE_PARTS: GuidePart[] = [
  {
    id: "lightpaper",
    title: "LightPaper workspace",
    guides: [
      {
        title: "Getting Started with LightPaper",
        lead: "Access the professional workspace for documents, spreadsheets, and presentations",
        topics: [
          {
            title: "How to Access",
            blocks: [
              {
                kind: "steps",
                items: [
                  "Navigate to your dashboard",
                  "Look for the LightPaper section",
                  "Choose between Document, Spreadsheet, or Presentation tabs",
                  "Start creating or load an existing project",
                ],
              },
            ],
          },
        ],
        tip: 'All your work is auto-saved! Projects are stored securely and can be accessed anytime from "My Files".',
      },
      {
        title: "Document Editor",
        lead: "Professional document creation and editing with rich formatting",
        topics: [
          {
            title: "Text Formatting",
            blocks: [
              {
                kind: "keys",
                items: [
                  {
                    label: "Bold",
                    keys: ["Ctrl", "B"],
                  },
                  {
                    label: "Italic",
                    keys: ["Ctrl", "I"],
                  },
                  {
                    label: "Underline",
                    keys: ["Ctrl", "U"],
                  },
                  {
                    label: "Strikethrough",
                    note: "Toolbar button",
                  },
                ],
              },
            ],
          },
          {
            title: "Font & Styling Options",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "9 Professional Fonts",
                    text: "Arial, Times New Roman, Courier New, Georgia, Verdana, Comic Sans MS, Impact, Lucida Console, Palatino Linotype",
                  },
                  {
                    term: "Font Sizes",
                    text: "8pt to 72pt for all text elements",
                  },
                  {
                    term: "Dark/Light Mode",
                    text: "Toggle between themes for comfortable editing",
                  },
                ],
              },
            ],
          },
          {
            title: "Page Format Options",
            blocks: [
              {
                kind: "chips",
                items: ["A4", "Letter", "Legal", "A3", "A5", "B4", "B5", "Executive", "Folio", "Tabloid"],
              },
            ],
          },
          {
            title: "Digital Signatures",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Draw Signature",
                    text: "Use your mouse or touch screen to draw your signature naturally",
                  },
                  {
                    term: "Type Signature",
                    text: "Type your name and choose from elegant font styles",
                  },
                ],
              },
            ],
          },
          {
            title: "Essential Shortcuts",
            blocks: [
              {
                kind: "keys",
                items: [
                  {
                    label: "Save Document",
                    keys: ["Ctrl", "S"],
                  },
                  {
                    label: "Undo",
                    keys: ["Ctrl", "Z"],
                  },
                  {
                    label: "Redo",
                    keys: ["Ctrl", "Y"],
                  },
                  {
                    label: "View Shortcuts",
                    keys: ["Ctrl", "/"],
                  },
                ],
              },
            ],
          },
          {
            title: "Save & Export",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Auto-Save",
                    text: "Your work is saved automatically as you type",
                  },
                  {
                    term: "Save Project",
                    text: "Press Ctrl+S or click Save to store your document",
                  },
                  {
                    term: "Load Projects",
                    text: 'Access saved documents from "My Files" drawer',
                  },
                ],
              },
            ],
          },
        ],
        tip: "Use Ctrl+/ to view all available keyboard shortcuts while working!",
      },
      {
        title: "Spreadsheet",
        lead: "Powerful Excel-like spreadsheet with formulas and data analysis",
        topics: [
          {
            title: "Getting Started",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Navigation",
                    text: "Click any cell to select it, use arrow keys to move",
                  },
                  {
                    term: "Editing",
                    text: "Double-click a cell or press Enter to start editing",
                  },
                  {
                    term: "Infinite Scrolling",
                    text: "Add more rows and columns as needed",
                  },
                ],
              },
            ],
          },
          {
            title: "Cell Formatting",
            blocks: [
              {
                kind: "keys",
                items: [
                  {
                    label: "Bold Text",
                    keys: ["Ctrl", "B"],
                  },
                  {
                    label: "Italic Text",
                    keys: ["Ctrl", "I"],
                  },
                  {
                    label: "Underline",
                    keys: ["Ctrl", "U"],
                  },
                  {
                    label: "Alignment",
                    note: "Left/Center/Right",
                  },
                ],
              },
            ],
          },
          {
            title: "Available Formulas",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "=SUM(A1:A10)",
                    text: "Calculate the sum of a range",
                  },
                  {
                    term: "=AVG(B1:B5)",
                    text: "Calculate the average value",
                  },
                  {
                    term: "=COUNT(C1:C20)",
                    text: "Count non-empty cells",
                  },
                  {
                    term: "=MAX(D1:D10)",
                    text: "Find the maximum value",
                  },
                  {
                    term: "=MIN(E1:E10)",
                    text: "Find the minimum value",
                  },
                  {
                    term: "=A1*B1",
                    text: "Basic arithmetic operations",
                  },
                ],
              },
            ],
          },
          {
            title: "Formula Builder Tool",
            blocks: [
              {
                kind: "text",
                text: "Use the built-in Formula Builder to create complex formulas without memorizing syntax:",
              },
              {
                kind: "steps",
                items: [
                  "Select a cell where you want the formula result",
                  'Click the "Formula" button in the toolbar',
                  "Choose your function (SUM, AVG, COUNT, etc.)",
                  "Select the cell range using the interactive picker",
                  'Click "Insert" to apply the formula',
                ],
              },
            ],
          },
          {
            title: "Import & Export",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Import Excel Files",
                    text: "Upload .xlsx files to continue working on existing spreadsheets",
                  },
                  {
                    term: "Export to Excel",
                    text: "Download your work as .xlsx files compatible with Excel and Google Sheets",
                  },
                ],
              },
            ],
          },
          {
            title: "Advanced Features",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Scientific Calculator",
                    text: "Built-in calculator for complex calculations",
                  },
                  {
                    term: "Auto-Save",
                    text: "Your spreadsheet is saved automatically",
                  },
                  {
                    term: "Undo/Redo",
                    text: "Full history of changes with unlimited undo",
                  },
                ],
              },
            ],
          },
        ],
        tip: 'Start formulas with "=" and use the Formula Builder for help with syntax!',
      },
      {
        title: "Presentation",
        lead: "Create stunning presentations with professional layouts and animations",
        topics: [
          {
            title: "Creating Slides",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Add Slide",
                    text: 'Click the "+" button to create a new slide',
                  },
                  {
                    term: "Delete Slide",
                    text: "Select a slide and click the trash icon",
                  },
                  {
                    term: "Duplicate",
                    text: "Press Ctrl+D to duplicate the current slide",
                  },
                  {
                    term: "Navigation",
                    text: "Use arrow keys or thumbnail strip to move between slides",
                  },
                ],
              },
            ],
          },
          {
            title: "Slide Layout Options",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Title Layout",
                    text: "Large centered title for section covers",
                  },
                  {
                    term: "Content Layout",
                    text: "Title with content area for text and bullet points",
                  },
                  {
                    term: "Two-Column Layout",
                    text: "Split content into two columns for comparisons",
                  },
                  {
                    term: "Image Layout",
                    text: "Full-screen image with title overlay",
                  },
                ],
              },
            ],
          },
          {
            title: "Slide Styling",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Background Colors",
                    text: "Choose from a palette of professional colors",
                  },
                  {
                    term: "Text Colors",
                    text: "Customize text color for readability and branding",
                  },
                  {
                    term: "Images",
                    text: "Upload images (max 5MB, PNG/JPG/WEBP)",
                  },
                  {
                    term: "Image Positioning",
                    text: "Drag and resize images to fit your design",
                  },
                ],
              },
            ],
          },
          {
            title: "Animations & Transitions",
            blocks: [
              {
                kind: "chips",
                label: "Slide Transitions",
                items: ["None", "Fade", "Slide", "Zoom"],
              },
              {
                kind: "chips",
                label: "Content Animations",
                items: ["None", "Fade In", "Slide In", "Zoom In"],
              },
            ],
          },
          {
            title: "Presentation Mode",
            blocks: [
              {
                kind: "text",
                text: "Enter full-screen presentation mode to present your slides",
              },
              {
                kind: "keys",
                items: [
                  {
                    label: "Start Presenting",
                    keys: ["F5"],
                  },
                  {
                    label: "Next Slide",
                    keys: ["→"],
                  },
                  {
                    label: "Previous Slide",
                    keys: ["←"],
                  },
                  {
                    label: "Exit",
                    keys: ["Esc"],
                  },
                ],
              },
            ],
          },
          {
            title: "Essential Shortcuts",
            blocks: [
              {
                kind: "keys",
                items: [
                  {
                    label: "Save Presentation",
                    keys: ["Ctrl", "S"],
                  },
                  {
                    label: "Duplicate Slide",
                    keys: ["Ctrl", "D"],
                  },
                  {
                    label: "Delete Slide",
                    keys: ["Delete"],
                  },
                  {
                    label: "View Shortcuts",
                    keys: ["?"],
                  },
                ],
              },
            ],
          },
          {
            title: "Export Options",
            blocks: [
              {
                kind: "text",
                text: "Export your presentations in various formats:",
              },
              {
                kind: "list",
                items: [
                  {
                    term: "Save Project",
                    text: "Store your presentation in the platform",
                  },
                  {
                    term: "Export",
                    text: "Download as a shareable file",
                  },
                ],
              },
            ],
          },
        ],
        tip: "Press F5 to start presenting, use arrow keys to navigate, and Esc to exit!",
      },
    ],
  },
  {
    id: "ai-tools",
    title: "AI tools",
    guides: [
      {
        title: "AI-Powered Tools",
        lead: "Leverage artificial intelligence to enhance your productivity",
        topics: [
          {
            title: "",
            blocks: [
              {
                kind: "text",
                text: "Our platform includes powerful AI tools to help you summarize content, analyze sentiment, translate text, understand documents, and automate tasks. All tools are accessible from the AI Features Hub in your dashboard.",
              },
            ],
          },
        ],
      },
      {
        title: "Smart Summaries",
        lead: "Generate concise summaries of long texts instantly",
        topics: [
          {
            title: "How to Use",
            blocks: [
              {
                kind: "steps",
                items: [
                  "Navigate to AI Features Hub from your dashboard",
                  'Click on "Smart Summaries" tool',
                  "Paste or type the text you want to summarize",
                  'Click "Generate AI Summary"',
                  "Review the summary and key takeaways",
                ],
              },
            ],
          },
          {
            title: "Best For",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    text: "Summarizing long articles, reports, or research papers",
                  },
                  {
                    text: "Extracting key points from meeting notes",
                  },
                  {
                    text: "Creating executive summaries for business documents",
                  },
                ],
              },
            ],
          },
        ],
        tip: "The AI automatically identifies and highlights the most important points from your text.",
      },
      {
        title: "Sentiment Analysis",
        lead: "Understand the emotional tone of any text",
        topics: [
          {
            title: "How It Works",
            blocks: [
              {
                kind: "text",
                text: "Our AI analyzes text to determine whether the sentiment is positive, negative, or neutral, along with a confidence score.",
              },
              {
                kind: "steps",
                items: [
                  "Open the Sentiment Analysis tool from AI Features Hub",
                  "Enter the text you want to analyze",
                  'Click "Analyze Sentiment"',
                  "Review the sentiment label and confidence score",
                ],
              },
            ],
          },
          {
            title: "Use Cases",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    text: "Analyzing customer feedback and reviews",
                  },
                  {
                    text: "Understanding social media sentiment",
                  },
                  {
                    text: "Monitoring brand perception",
                  },
                  {
                    text: "Evaluating employee feedback",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "AI Translator",
        lead: "Translate text into multiple languages instantly",
        topics: [
          {
            title: "Supported Languages",
            blocks: [
              {
                kind: "chips",
                items: [
                  "Spanish",
                  "French",
                  "German",
                  "Italian",
                  "Portuguese",
                  "Russian",
                  "Chinese",
                  "Japanese",
                  "Korean",
                  "Arabic",
                  "Hindi",
                  "Dutch",
                ],
              },
            ],
          },
          {
            title: "How to Translate",
            blocks: [
              {
                kind: "steps",
                items: [
                  "Access the AI Translator from AI Features Hub",
                  "Paste or type the text to translate",
                  "Select the target language from the dropdown",
                  'Click "Translate"',
                  "Copy or use the translated text",
                ],
              },
            ],
          },
        ],
        tip: "Translations are cached for faster access when you need them again!",
      },
      {
        title: "Document Analysis",
        lead: "Extract insights from images and documents using AI vision",
        topics: [
          {
            title: "What It Can Do",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    text: "Extract text from images (OCR)",
                  },
                  {
                    text: "Analyze document structure and content",
                  },
                  {
                    text: "Identify objects and elements in images",
                  },
                  {
                    text: "Generate descriptions of visual content",
                  },
                ],
              },
            ],
          },
          {
            title: "How to Use",
            blocks: [
              {
                kind: "steps",
                items: [
                  "Open Document Analysis from AI Features Hub",
                  "Enter the URL of an image or document",
                  'Click "Analyze Document"',
                  "Review the AI-generated insights and analysis",
                ],
              },
            ],
          },
        ],
      },
      {
        title: "Task Automation",
        lead: "Automate repetitive tasks and workflows with AI",
        topics: [
          {
            title: "Automation Capabilities",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    text: "Create automated workflows based on triggers and actions",
                  },
                  {
                    text: "Schedule recurring tasks and reminders",
                  },
                  {
                    text: "Set up conditional logic for complex workflows",
                  },
                  {
                    text: "Monitor and manage active automations",
                  },
                ],
              },
            ],
          },
          {
            title: "Getting Started",
            blocks: [
              {
                kind: "steps",
                items: [
                  "Navigate to Task Automation in AI Features Hub",
                  "Create a new automation",
                  "Define the trigger condition",
                  "Specify the action to perform",
                  "Activate and test your automation",
                ],
              },
            ],
          },
        ],
        tip: "Start simple with basic automations, then build more complex workflows as needed!",
      },
    ],
  },
  {
    id: "platform",
    title: "Platform features",
    guides: [
      {
        title: "Dashboard Navigation",
        lead: "Understanding your personalized dashboard",
        topics: [
          {
            title: "Dashboard Sections",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Quick Actions",
                    text: "Access frequently used features instantly",
                  },
                  {
                    term: "Recent Activity",
                    text: "See your latest projects and interactions",
                  },
                  {
                    term: "Notifications",
                    text: "Stay updated with important alerts",
                  },
                  {
                    term: "Analytics",
                    text: "Track your progress and engagement",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "Profile Management",
        lead: "Customize your profile and settings",
        topics: [
          {
            title: "Profile Features",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Avatar & Bio",
                    text: "Personalize your profile with photos and description",
                  },
                  {
                    term: "Role Selection",
                    text: "Choose your role (Startup, Mentor, Advisor, Investor, Student)",
                  },
                  {
                    term: "Professional Background",
                    text: "Add your experience, education, and skills",
                  },
                  {
                    term: "Settings",
                    text: "Manage notifications, privacy, and account preferences",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "Networking Features",
        lead: "Connect with other users and build your network",
        topics: [
          {
            title: "Networking Tools",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Network Browser",
                    text: "Discover users based on role and interests",
                  },
                  {
                    term: "Connection Requests",
                    text: "Send and manage connection requests",
                  },
                  {
                    term: "Messaging",
                    text: "Direct messaging with your connections",
                  },
                  {
                    term: "Follow System",
                    text: "Follow users to stay updated on their activity",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "Events Calendar",
        lead: "Discover and manage events",
        topics: [
          {
            title: "Event Features",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Browse Events",
                    text: "Discover workshops, webinars, and networking events",
                  },
                  {
                    term: "RSVP",
                    text: "Register for events you want to attend",
                  },
                  {
                    term: "Create Events",
                    text: "Host your own events and invite connections",
                  },
                  {
                    term: "Calendar Integration",
                    text: "Sync with your personal calendar",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "CRM Board",
        lead: "Manage your relationships and deals",
        topics: [
          {
            title: "CRM Features",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Pipeline Management",
                    text: "Track deals through different stages",
                  },
                  {
                    term: "Contact Cards",
                    text: "Store contact information and interaction history",
                  },
                  {
                    term: "Task Management",
                    text: "Create and track follow-up tasks",
                  },
                  {
                    term: "Notes & Tags",
                    text: "Organize contacts with notes and tags",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "Educational Resources",
        lead: "Learn and grow with courses and materials",
        topics: [
          {
            title: "Learning Features",
            blocks: [
              {
                kind: "list",
                items: [
                  {
                    term: "Course Library",
                    text: "Access courses on entrepreneurship, technology, and business",
                  },
                  {
                    term: "Progress Tracking",
                    text: "Monitor your learning progress and completion",
                  },
                  {
                    term: "Certificates",
                    text: "Earn certificates upon course completion",
                  },
                  {
                    term: "Study Groups",
                    text: "Join or create study groups with other learners",
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
