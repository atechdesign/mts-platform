# Styling Standards - MTS Exporter Frontend

> **Note for GitHub Copilot**: This document defines styling conventions using MUI and Tailwind CSS. Follow these standards when generating UI components, styling code, or theme configurations.

## Overview
This document outlines styling conventions and best practices for the MTS Exporter Frontend using Material-UI (MUI) v5+ as the primary UI framework, combined with Tailwind CSS for utility classes and responsive design.

## MUI Theme Configuration

### Primary Theme Setup
```typescript
// shared/theme/index.ts
import { createTheme, ThemeOptions } from '@mui/material/styles';
import { palette } from './palette';
import { typography } from './typography';
import { components } from './components';
import { breakpoints } from './breakpoints';

export const exporterTheme = createTheme({
  palette,
  typography,
  components,
  breakpoints,
  spacing: 8, // 8px base unit
  shape: {
    borderRadius: 8, // Consistent border radius
  },
  shadows: [
    'none',
    '0px 2px 4px rgba(0, 0, 0, 0.1)',
    '0px 4px 8px rgba(0, 0, 0, 0.12)',
    '0px 8px 16px rgba(0, 0, 0, 0.14)',
    // ... more shadow definitions
  ],
} as ThemeOptions);
```

### Color Palette
```typescript
// shared/theme/palette.ts
import { PaletteOptions } from '@mui/material/styles';

export const palette: PaletteOptions = {
  mode: 'light',
  primary: {
    main: '#1976d2',     // Exporter primary blue
    light: '#42a5f5',
    dark: '#1565c0',
    contrastText: '#ffffff',
  },
  secondary: {
    main: '#dc004e',     // Accent red for actions
    light: '#ff5983',
    dark: '#9a0036',
    contrastText: '#ffffff',
  },
  success: {
    main: '#2e7d32',     // Green for success states
    light: '#4caf50',
    dark: '#1b5e20',
  },
  warning: {
    main: '#f57c00',     // Orange for warnings
    light: '#ff9800',
    dark: '#e65100',
  },
  error: {
    main: '#d32f2f',     // Red for errors
    light: '#f44336',
    dark: '#c62828',
  },
  info: {
    main: '#0288d1',     // Blue for info
    light: '#03a9f4',
    dark: '#01579b',
  },
  background: {
    default: '#f5f5f5',  // Light gray background
    paper: '#ffffff',    // White cards/surfaces
  },
  text: {
    primary: 'rgba(0, 0, 0, 0.87)',
    secondary: 'rgba(0, 0, 0, 0.6)',
    disabled: 'rgba(0, 0, 0, 0.38)',
  },
  divider: 'rgba(0, 0, 0, 0.12)',
};
```

### Typography System
```typescript
// shared/theme/typography.ts
import { TypographyOptions } from '@mui/material/styles/createTypography';

export const typography: TypographyOptions = {
  fontFamily: [
    'Inter',
    'Noto Sans Lao', // For Lao language support
    '-apple-system',
    'BlinkMacSystemFont',
    '"Segoe UI"',
    'Roboto',
    'sans-serif',
  ].join(','),
  
  // Heading styles
  h1: {
    fontSize: '2.5rem',
    fontWeight: 700,
    lineHeight: 1.2,
    letterSpacing: '-0.02em',
  },
  h2: {
    fontSize: '2rem',
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacing: '-0.01em',
  },
  h3: {
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  h4: {
    fontSize: '1.25rem',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  h5: {
    fontSize: '1.125rem',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  h6: {
    fontSize: '1rem',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  
  // Body text
  body1: {
    fontSize: '1rem',
    lineHeight: 1.6,
    fontWeight: 400,
  },
  body2: {
    fontSize: '0.875rem',
    lineHeight: 1.5,
    fontWeight: 400,
  },
  
  // UI text
  button: {
    fontSize: '0.875rem',
    fontWeight: 500,
    textTransform: 'none' as const,
    letterSpacing: '0.02em',
  },
  caption: {
    fontSize: '0.75rem',
    lineHeight: 1.4,
    fontWeight: 400,
  },
  overline: {
    fontSize: '0.75rem',
    fontWeight: 500,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
  },
};
```

## MUI Component Styling Guidelines

### Button Components
```typescript
// shared/theme/components.ts - Button overrides
MuiButton: {
  styleOverrides: {
    root: {
      borderRadius: 8,
      padding: '8px 16px',
      fontSize: '0.875rem',
      fontWeight: 500,
      textTransform: 'none',
      boxShadow: 'none',
      '&:hover': {
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
      },
    },
    containedPrimary: {
      background: 'linear-gradient(45deg, #1976d2 30%, #42a5f5 90%)',
      '&:hover': {
        background: 'linear-gradient(45deg, #1565c0 30%, #1976d2 90%)',
      },
    },
    sizeLarge: {
      padding: '12px 24px',
      fontSize: '1rem',
    },
    sizeSmall: {
      padding: '6px 12px',
      fontSize: '0.75rem',
    },
  },
},
```

### Card Components
```typescript
MuiCard: {
  styleOverrides: {
    root: {
      borderRadius: 12,
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
      border: '1px solid rgba(0, 0, 0, 0.05)',
      transition: 'all 0.2s ease-in-out',
      '&:hover': {
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.15)',
        transform: 'translateY(-2px)',
      },
    },
  },
},
```

### Form Components
```typescript
MuiTextField: {
  defaultProps: {
    variant: 'outlined',
    size: 'medium',
  },
  styleOverrides: {
    root: {
      '& .MuiOutlinedInput-root': {
        borderRadius: 8,
        backgroundColor: '#fafafa',
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: '#1976d2',
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderColor: '#1976d2',
          borderWidth: 2,
        },
      },
      '& .MuiInputLabel-root.Mui-focused': {
        color: '#1976d2',
      },
    },
  },
},
```

## Tailwind CSS Integration

### Tailwind Configuration for MUI Integration
```typescript
// tailwind.config.ts
import type { Config } from 'tailwindcss';

// MUI-compatible Tailwind configuration

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/shared/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  important: '#__next', // Ensure Tailwind takes precedence over MUI when needed
  corePlugins: {
    // Disable Tailwind's preflight to avoid conflicts with MUI
    preflight: false,
  },
  theme: {
    extend: {
      // Extend MUI's breakpoints
      screens: {
        xs: '0px',
        sm: '600px',
        md: '900px',
        lg: '1200px',
        xl: '1536px',
      },
      
      // Utility colors that complement MUI
      colors: {
        // Exporter-specific colors
        'exporter-primary': '#1976d2',
        'exporter-secondary': '#dc004e',
        'exporter-success': '#2e7d32',
        'exporter-warning': '#f57c00',
        'exporter-error': '#d32f2f',
        'exporter-info': '#0288d1',
        
        // Background utilities
        'exporter-bg': '#f5f5f5',
        'exporter-surface': '#ffffff',
        'exporter-border': 'rgba(0, 0, 0, 0.12)',
      },
      
      // Spacing that matches MUI's 8px system
      spacing: {
        '0.5': '4px',   // theme.spacing(0.5)
        '1': '8px',     // theme.spacing(1)
        '1.5': '12px',  // theme.spacing(1.5)
        '2': '16px',    // theme.spacing(2)
        '3': '24px',    // theme.spacing(3)
        '4': '32px',    // theme.spacing(4)
        '5': '40px',    // theme.spacing(5)
        '6': '48px',    // theme.spacing(6)
      },
      
      // Border radius matching MUI
      borderRadius: {
        'mui': '8px',     // theme.shape.borderRadius
        'mui-lg': '12px', // Large cards
        'mui-xl': '16px', // Extra large elements
      },
      
      // Box shadows matching MUI elevation
      boxShadow: {
        'mui-1': '0px 2px 4px rgba(0, 0, 0, 0.1)',
        'mui-2': '0px 4px 8px rgba(0, 0, 0, 0.12)',
        'mui-3': '0px 8px 16px rgba(0, 0, 0, 0.14)',
        'mui-4': '0px 12px 24px rgba(0, 0, 0, 0.16)',
      },
    },
  },
  plugins: [
    // Tailwind plugins that work well with MUI
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
  ],
};

export default config;
```

## Styling Best Practices

### MUI + Tailwind Harmony
```typescript
// ✅ Good: Use MUI for components, Tailwind for utilities
import { Box, Typography } from '@mui/material';

function ExporterCard() {
  return (
    <Box 
      component="div"
      className="p-4 rounded-mui shadow-mui-2" // Tailwind utilities
      sx={{ 
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider' 
      }} // MUI sx prop for theme-aware styles
    >
      <Typography variant="h6" className="mb-2"> // MUI component + Tailwind spacing
        Card Title
      </Typography>
    </Box>
  );
}

// ❌ Avoid: Mixing conflicting styles
function BadExample() {
  return (
    <div className="bg-blue-500 p-4"> {/* Tailwind background */}
      <Typography 
        sx={{ bgcolor: 'primary.main' }} // MUI background - conflict!
      >
        Conflicting styles
      </Typography>
    </div>
  );
}
```

### Responsive Design with MUI Breakpoints
```typescript
// Use MUI's useTheme for responsive logic
import { useTheme, useMediaQuery } from '@mui/material';

function ResponsiveComponent() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.down('md'));
  
  return (
    <Box
      sx={{
        p: { xs: 2, sm: 3, md: 4 }, // MUI responsive spacing
        display: { xs: 'block', md: 'flex' }, // MUI responsive display
      }}
      className={`
        ${isMobile ? 'flex-col' : 'flex-row'} 
        gap-4 
        rounded-mui
      `} // Tailwind utilities with conditional classes
    >
      {/* Content */}
    </Box>
  );
}
```

### Color Usage Guidelines
```typescript
// ✅ Preferred: Use MUI theme colors
<Button 
  sx={{ 
    bgcolor: 'primary.main',
    '&:hover': { bgcolor: 'primary.dark' }
  }}
>
  Primary Action
</Button>

// ✅ Alternative: Use exporter color utilities for custom elements
<div className="bg-exporter-primary text-white rounded-mui p-2">
  Custom Element
</div>

// ❌ Avoid: Hardcoded colors that don't match theme
<div className="bg-blue-600"> {/* Use exporter-primary instead */}
  Inconsistent Color
</div>
```

### Spacing Consistency
```typescript
// ✅ Good: Use MUI spacing system
<Stack spacing={2}> {/* MUI spacing */}
  <Typography>Item 1</Typography>
  <Typography>Item 2</Typography>
</Stack>

// ✅ Good: Use Tailwind spacing that matches MUI
<div className="space-y-2"> {/* 16px spacing = theme.spacing(2) */}
  <div>Item 1</div>
  <div>Item 2</div>
</div>

// ❌ Avoid: Inconsistent spacing values
<div className="space-y-3.5"> {/* 14px doesn't match MUI's 8px system */}
  <div>Item 1</div>
  <div>Item 2</div>
</div>
```

## Component-Specific Styling

### Exporter Dashboard Layout
```typescript
// Layout with MUI + Tailwind
function ExporterLayout({ children }: { children: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* Sidebar */}
      <Drawer
        variant="permanent"
        sx={{
          width: 240,
          '& .MuiDrawer-paper': {
            width: 240,
            boxSizing: 'border-box',
          },
        }}
        className="border-r border-exporter-border"
      >
        <div className="p-4">
          <Typography variant="h6" className="font-bold">
            MTS Exporter
          </Typography>
        </div>
      </Drawer>
      
      {/* Main content */}
      <Box 
        component="main" 
        className="flex-1 bg-exporter-bg"
        sx={{ p: 3 }}
      >
        {children}
      </Box>
    </Box>
  );
}
```

### Form Styling
```typescript
function ExporterForm() {
  return (
    <Card className="rounded-mui-lg shadow-mui-2">
      <CardHeader 
        title="Form Title"
        className="border-b border-exporter-border"
      />
      <CardContent className="p-6">
        <Stack spacing={3}>
          <TextField
            label="Name"
            variant="outlined"
            fullWidth
            className="mb-4" // Additional Tailwind spacing if needed
          />
          <TextField
            label="Email"
            type="email"
            variant="outlined"
            fullWidth
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
```

## Animation and Transitions
```typescript
// MUI transitions with custom timing
const theme = createTheme({
  transitions: {
    duration: {
      shortest: 150,
      shorter: 200,
      short: 250,
      standard: 300,
      complex: 375,
      enteringScreen: 225,
      leavingScreen: 195,
    },
  },
});

// Use in components
<Card
  sx={{
    transition: theme.transitions.create(['transform', 'box-shadow'], {
      duration: theme.transitions.duration.short,
    }),
    '&:hover': {
      transform: 'translateY(-4px)',
      boxShadow: 'mui-3',
    },
  }}
>
  Animated Card
</Card>
```

## Dark Mode Support (Future)
```typescript
// Prepare for dark mode
const theme = createTheme({
  palette: {
    mode: 'light', // Will be dynamic
    primary: {
      main: '#1976d2',
    },
    background: {
      default: '#f5f5f5',
      paper: '#ffffff',
    },
  },
});

// Dark mode colors in Tailwind config
const darkColors = {
  'exporter-bg-dark': '#121212',
  'exporter-surface-dark': '#1e1e1e',
  'exporter-border-dark': 'rgba(255, 255, 255, 0.12)',
};
```

## Performance Considerations
- Use `sx` prop for theme-dependent styles
- Use Tailwind classes for static utilities
- Avoid inline styles when possible
- Use MUI's `styled` for complex custom components
- Leverage MUI's built-in responsive system

## Accessibility Guidelines
- Follow MUI's accessibility recommendations
- Use semantic HTML elements
- Ensure proper color contrast ratios
- Provide proper ARIA labels and descriptions
- Test with screen readers
- Support keyboard navigation

---

**สำคัญ**: ใช้ MUI เป็นหลักสำหรับ components และ Tailwind เป็น utilities เสริม อย่าให้เกิดความขัดแย้งระหว่างสอง framework
        '18': '4.5rem',
        '88': '22rem',
      },
      // Custom breakpoints
      screens: {
        'xs': '475px',
        '3xl': '1680px',
      },
      // Custom animations
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-gentle': 'bounceGentle 2s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        bounceGentle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('@tailwindcss/forms'),
    require('@tailwindcss/aspect-ratio'),
  ],
};

export default config;
```

### CSS Variables Setup
```css
/* src/styles/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    /* Primary brand colors */
    --color-primary-50: 239 246 255;
    --color-primary-100: 219 234 254;
    --color-primary-200: 191 219 254;
    --color-primary-300: 147 197 253;
    --color-primary-400: 96 165 250;
    --color-primary-500: 59 130 246;
    --color-primary-600: 37 99 235;
    --color-primary-700: 29 78 216;
    --color-primary-800: 30 64 175;
    --color-primary-900: 30 58 138;
    --color-primary-950: 23 37 84;
    
    /* Neutral colors */
    --color-gray-50: 249 250 251;
    --color-gray-100: 243 244 246;
    --color-gray-200: 229 231 235;
    --color-gray-300: 209 213 219;
    --color-gray-400: 156 163 175;
    --color-gray-500: 107 114 128;
    --color-gray-600: 75 85 99;
    --color-gray-700: 55 65 81;
    --color-gray-800: 31 41 55;
    --color-gray-900: 17 24 39;
    --color-gray-950: 3 7 18;
    
    /* Semantic colors */
    --color-success-50: 240 253 244;
    --color-success-500: 34 197 94;
    --color-success-600: 22 163 74;
    
    --color-warning-50: 255 251 235;
    --color-warning-500: 245 158 11;
    --color-warning-600: 217 119 6;
    
    --color-error-50: 254 242 242;
    --color-error-500: 239 68 68;
    --color-error-600: 220 38 38;
    
    /* Typography */
    --font-inter: 'Inter', system-ui, sans-serif;
    --font-playfair: 'Playfair Display', Georgia, serif;
    --font-fira-code: 'Fira Code', Consolas, monospace;
    
    /* Layout */
    --max-width: 1280px;
    --header-height: 4rem;
    --sidebar-width: 16rem;
    
    /* Shadows */
    --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
    --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
    --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
    
    /* Border radius */
    --radius-sm: 0.375rem;
    --radius-md: 0.5rem;
    --radius-lg: 0.75rem;
    --radius-xl: 1rem;
  }
  
  .dark {
    /* Dark mode overrides */
    --color-gray-50: 3 7 18;
    --color-gray-100: 17 24 39;
    --color-gray-200: 31 41 55;
    --color-gray-300: 55 65 81;
    --color-gray-400: 75 85 99;
    --color-gray-500: 107 114 128;
    --color-gray-600: 156 163 175;
    --color-gray-700: 209 213 219;
    --color-gray-800: 229 231 235;
    --color-gray-900: 243 244 246;
    --color-gray-950: 249 250 251;
  }
  
  /* Base styles */
  html {
    @apply scroll-smooth;
  }
  
  body {
    @apply bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100;
    @apply font-sans antialiased;
  }
  
  /* Focus styles */
  *:focus {
    @apply outline-none ring-2 ring-primary-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-950;
  }
  
  /* Selection styles */
  ::selection {
    @apply bg-primary-200 text-primary-900 dark:bg-primary-800 dark:text-primary-100;
  }
}
```

## Component Styling Patterns

### Base Component Structure
```typescript
// Use consistent class organization
<div className={cn(
  // Layout & positioning
  "relative flex items-center justify-between",
  // Spacing
  "px-4 py-2 mb-4",
  // Colors & backgrounds
  "bg-white dark:bg-gray-900",
  "text-gray-900 dark:text-gray-100",
  // Borders & shadows
  "border border-gray-200 dark:border-gray-800",
  "rounded-lg shadow-sm",
  // States & interactions
  "hover:bg-gray-50 dark:hover:bg-gray-800",
  "focus:ring-2 focus:ring-primary-500",
  "transition-colors duration-200",
  // Responsive
  "md:px-6 md:py-3",
  // Conditional classes
  isActive && "bg-primary-50 dark:bg-primary-900/20",
  disabled && "opacity-50 cursor-not-allowed",
  className // Allow override
)}>
```

### Button Component Variants
```typescript
// shared/components/ui/Button.tsx
import { cn } from '@/shared/utils/cn';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const buttonVariants = {
  variant: {
    primary: [
      'bg-primary-600 text-white',
      'hover:bg-primary-700',
      'focus:ring-primary-500',
      'disabled:bg-primary-300 disabled:cursor-not-allowed'
    ],
    secondary: [
      'bg-gray-600 text-white',
      'hover:bg-gray-700',
      'focus:ring-gray-500',
      'disabled:bg-gray-300 disabled:cursor-not-allowed'
    ],
    outline: [
      'border border-gray-300 bg-white text-gray-700',
      'hover:bg-gray-50',
      'focus:ring-gray-500',
      'dark:border-gray-600 dark:bg-gray-900 dark:text-gray-300',
      'dark:hover:bg-gray-800'
    ],
    ghost: [
      'bg-transparent text-gray-700',
      'hover:bg-gray-100',
      'focus:ring-gray-500',
      'dark:text-gray-300 dark:hover:bg-gray-800'
    ],
    destructive: [
      'bg-error-600 text-white',
      'hover:bg-error-700',
      'focus:ring-error-500',
      'disabled:bg-error-300 disabled:cursor-not-allowed'
    ]
  },
  size: {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
    xl: 'px-8 py-4 text-lg'
  }
};

export const Button = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  children,
  className,
  disabled,
  ...props
}: ButtonProps) => {
  return (
    <button
      className={cn(
        // Base styles
        'inline-flex items-center justify-center gap-2',
        'font-medium rounded-md',
        'transition-colors duration-200',
        'focus:outline-none focus:ring-2 focus:ring-offset-2',
        'disabled:pointer-events-none',
        
        // Variants
        buttonVariants.variant[variant],
        buttonVariants.size[size],
        
        // Loading state
        isLoading && 'cursor-wait',
        
        className
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <LoadingSpinner className="w-4 h-4" />
      ) : leftIcon ? (
        leftIcon
      ) : null}
      
      {children}
      
      {rightIcon && !isLoading && rightIcon}
    </button>
  );
};
```

### Card Component System
```typescript
// shared/components/ui/Card.tsx
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'outlined' | 'elevated' | 'ghost';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const cardVariants = {
  variant: {
    default: 'bg-white dark:bg-gray-900 shadow-sm',
    outlined: 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800',
    elevated: 'bg-white dark:bg-gray-900 shadow-lg',
    ghost: 'bg-transparent'
  },
  padding: {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8'
  }
};

export const Card = ({
  variant = 'default',
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) => {
  return (
    <div
      className={cn(
        'rounded-lg',
        cardVariants.variant[variant],
        cardVariants.padding[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col space-y-1.5 pb-4', className)} {...props} />
);

export const CardTitle = ({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={cn('text-lg font-semibold leading-none tracking-tight', className)} {...props} />
);

export const CardContent = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('pt-0', className)} {...props} />
);

export const CardFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex items-center pt-4', className)} {...props} />
);
```

## Dark Mode Implementation

### Theme Provider
```typescript
// shared/contexts/ThemeContext.tsx
'use client';

import { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  
  useEffect(() => {
    // Load theme from localStorage
    const stored = localStorage.getItem('theme') as Theme;
    if (stored) {
      setTheme(stored);
    }
  }, []);
  
  useEffect(() => {
    const root = window.document.documentElement;
    
    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setResolvedTheme(systemTheme);
      root.classList.toggle('dark', systemTheme === 'dark');
    } else {
      setResolvedTheme(theme);
      root.classList.toggle('dark', theme === 'dark');
    }
    
    localStorage.setItem('theme', theme);
  }, [theme]);
  
  // Listen for system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = () => {
      if (theme === 'system') {
        const systemTheme = mediaQuery.matches ? 'dark' : 'light';
        setResolvedTheme(systemTheme);
        window.document.documentElement.classList.toggle('dark', systemTheme === 'dark');
      }
    };
    
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);
  
  return (
    <ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
```

### Theme Toggle Component
```typescript
// shared/components/ui/ThemeToggle.tsx
import { Moon, Sun, Monitor } from 'lucide-react';
import { useTheme } from '@/shared/contexts/ThemeContext';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  
  const themes = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'dark', icon: Moon, label: 'Dark' },
    { value: 'system', icon: Monitor, label: 'System' },
  ] as const;
  
  return (
    <div className="flex items-center rounded-lg bg-gray-100 dark:bg-gray-800 p-1">
      {themes.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          className={cn(
            'flex items-center justify-center w-8 h-8 rounded-md transition-colors',
            theme === value
              ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-gray-100'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
          )}
          title={`Switch to ${label} theme`}
        >
          <Icon className="w-4 h-4" />
        </button>
      ))}
    </div>
  );
}
```

## Responsive Design

### Mobile-First Approach
```typescript
// Always start with mobile styles, then add larger breakpoints
<div className={cn(
  // Mobile (default)
  "flex flex-col space-y-4 p-4",
  // Small tablets
  "sm:space-y-6 sm:p-6",
  // Tablets
  "md:flex-row md:space-y-0 md:space-x-6 md:p-8",
  // Desktop
  "lg:space-x-8 lg:p-12",
  // Large desktop
  "xl:max-w-7xl xl:mx-auto"
)}>
```

### Responsive Typography
```typescript
// Typography scale that works across devices
<h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold leading-tight">
  Main Heading
</h1>

<h2 className="text-xl sm:text-2xl md:text-3xl font-semibold">
  Section Heading
</h2>

<p className="text-sm sm:text-base md:text-lg leading-relaxed">
  Body text with good readability across devices
</p>
```

### Responsive Layout Patterns
```typescript
// Grid layouts that adapt to screen size
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
  {posts.map(post => (
    <PostCard key={post.id} post={post} />
  ))}
</div>

// Sidebar layout
<div className="flex flex-col lg:flex-row gap-8">
  <main className="flex-1 min-w-0">
    <PostContent />
  </main>
  <aside className="w-full lg:w-80 shrink-0">
    <Sidebar />
  </aside>
</div>

// Navigation that collapses on mobile
<nav className="hidden md:flex items-center space-x-6">
  <NavLinks />
</nav>
<button className="md:hidden" onClick={toggleMobileMenu}>
  <MenuIcon />
</button>
```

## Animation & Transitions

### Smooth Transitions
```typescript
// Standard transition classes
const transitions = {
  fast: 'transition-all duration-150 ease-in-out',
  normal: 'transition-all duration-200 ease-in-out',
  slow: 'transition-all duration-300 ease-in-out',
  colors: 'transition-colors duration-200 ease-in-out',
  transform: 'transition-transform duration-200 ease-in-out',
  opacity: 'transition-opacity duration-200 ease-in-out',
};

// Usage in components
<button className={cn(
  'px-4 py-2 bg-primary-600 text-white rounded-md',
  'hover:bg-primary-700 hover:scale-105',
  'active:scale-95',
  transitions.normal
)}>
  Interactive Button
</button>
```

### Page Transitions
```typescript
// Page transition wrapper
export const PageTransition = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="animate-fade-in">
      {children}
    </div>
  );
};

// Loading states with animations
export const LoadingSpinner = ({ className }: { className?: string }) => (
  <div className={cn('animate-spin rounded-full border-2 border-gray-300 border-t-primary-600', className)} />
);

// Stagger animations for lists
export const StaggeredList = ({ children }: { children: React.ReactNode[] }) => {
  return (
    <div>
      {children.map((child, index) => (
        <div
          key={index}
          className="animate-slide-up"
          style={{ animationDelay: `${index * 100}ms` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
};
```

## Typography System

### Font Configuration
```typescript
// app/layout.tsx - Font setup
import { Inter, Playfair_Display, Fira_Code } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-playfair',
});

const firaCode = Fira_Code({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-fira-code',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable} ${firaCode.variable}`}>
      <body className="font-sans">
        {children}
      </body>
    </html>
  );
}
```

### Typography Components
```typescript
// shared/components/ui/Typography.tsx
interface TypographyProps extends React.HTMLAttributes<HTMLElement> {
  variant?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'body' | 'small' | 'caption';
  weight?: 'light' | 'normal' | 'medium' | 'semibold' | 'bold';
  color?: 'primary' | 'secondary' | 'muted' | 'success' | 'warning' | 'error';
  align?: 'left' | 'center' | 'right' | 'justify';
  as?: React.ElementType;
}

const typographyVariants = {
  variant: {
    h1: 'text-3xl sm:text-4xl md:text-5xl font-bold leading-tight font-serif',
    h2: 'text-2xl sm:text-3xl md:text-4xl font-semibold leading-tight font-serif',
    h3: 'text-xl sm:text-2xl md:text-3xl font-semibold leading-snug',
    h4: 'text-lg sm:text-xl md:text-2xl font-medium leading-snug',
    h5: 'text-base sm:text-lg font-medium leading-normal',
    h6: 'text-sm sm:text-base font-medium leading-normal',
    body: 'text-sm sm:text-base leading-relaxed',
    small: 'text-xs sm:text-sm leading-normal',
    caption: 'text-xs leading-tight',
  },
  weight: {
    light: 'font-light',
    normal: 'font-normal',
    medium: 'font-medium',
    semibold: 'font-semibold',
    bold: 'font-bold',
  },
  color: {
    primary: 'text-gray-900 dark:text-gray-100',
    secondary: 'text-gray-700 dark:text-gray-300',
    muted: 'text-gray-500 dark:text-gray-400',
    success: 'text-success-600 dark:text-success-400',
    warning: 'text-warning-600 dark:text-warning-400',
    error: 'text-error-600 dark:text-error-400',
  },
  align: {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
    justify: 'text-justify',
  },
};

export const Typography = ({
  variant = 'body',
  weight,
  color = 'primary',
  align = 'left',
  as,
  className,
  children,
  ...props
}: TypographyProps) => {
  const Component = as || getDefaultElement(variant);
  
  return (
    <Component
      className={cn(
        typographyVariants.variant[variant],
        weight && typographyVariants.weight[weight],
        typographyVariants.color[color],
        typographyVariants.align[align],
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
};

function getDefaultElement(variant: string): React.ElementType {
  const elementMap = {
    h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4', h5: 'h5', h6: 'h6',
    body: 'p', small: 'span', caption: 'span',
  };
  return elementMap[variant as keyof typeof elementMap] || 'p';
}
```

## Form Styling

### Input Components
```typescript
// shared/components/ui/Input.tsx
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helpText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = ({
  label,
  error,
  helpText,
  leftIcon,
  rightIcon,
  className,
  ...props
}: InputProps) => {
  return (
    <div className="space-y-1">
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
      )}
      
      <div className="relative">
        {leftIcon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            {leftIcon}
          </div>
        )}
        
        <input
          className={cn(
            // Base styles
            'block w-full rounded-md border-gray-300 dark:border-gray-600',
            'bg-white dark:bg-gray-900',
            'text-gray-900 dark:text-gray-100',
            'placeholder-gray-400 dark:placeholder-gray-500',
            
            // Focus styles
            'focus:border-primary-500 focus:ring-primary-500',
            'focus:ring-1 focus:ring-offset-0',
            
            // Error styles
            error && 'border-error-500 focus:border-error-500 focus:ring-error-500',
            
            // Icon padding
            leftIcon && 'pl-10',
            rightIcon && 'pr-10',
            
            // Disabled styles
            'disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed',
            'dark:disabled:bg-gray-800 dark:disabled:text-gray-400',
            
            className
          )}
          {...props}
        />
        
        {rightIcon && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            {rightIcon}
          </div>
        )}
      </div>
      
      {error && (
        <p className="text-sm text-error-600 dark:text-error-400">{error}</p>
      )}
      
      {helpText && !error && (
        <p className="text-sm text-gray-500 dark:text-gray-400">{helpText}</p>
      )}
    </div>
  );
};
```

## Utility Classes

### Custom Component Classes
```css
/* src/styles/components.css */
@layer components {
  /* Container utilities */
  .container-padding {
    @apply px-4 sm:px-6 lg:px-8;
  }
  
  .container-max-width {
    @apply max-w-7xl mx-auto;
  }
  
  .container {
    @apply container-max-width container-padding;
  }
  
  /* Text utilities */
  .text-balance {
    text-wrap: balance;
  }
  
  .text-pretty {
    text-wrap: pretty;
  }
  
  /* Gradient utilities */
  .gradient-primary {
    @apply bg-gradient-to-r from-primary-600 to-primary-800;
  }
  
  .gradient-text {
    @apply bg-gradient-to-r from-primary-600 to-primary-800 bg-clip-text text-transparent;
  }
  
  /* Card utilities */
  .card-hover {
    @apply transition-all duration-200 hover:shadow-lg hover:-translate-y-1;
  }
  
  /* Focus utilities */
  .focus-ring {
    @apply focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2;
  }
  
  /* Prose styling for blog content */
  .prose-blog {
    @apply prose prose-gray dark:prose-invert max-w-none;
    @apply prose-headings:font-serif prose-headings:font-semibold;
    @apply prose-h1:text-3xl prose-h2:text-2xl prose-h3:text-xl;
    @apply prose-p:leading-relaxed prose-p:mb-4;
    @apply prose-a:text-primary-600 prose-a:no-underline hover:prose-a:underline;
    @apply prose-code:bg-gray-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded;
    @apply dark:prose-code:bg-gray-800;
  }
}
```

## Performance Optimizations

### CSS Optimization
```typescript
// Purge unused styles in production
// tailwind.config.ts
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  // Enable JIT mode for better performance
  mode: 'jit',
  // Purge options
  options: {
    safelist: [
      // Dynamic classes that might be purged
      'bg-success-50', 'bg-warning-50', 'bg-error-50',
      'text-success-600', 'text-warning-600', 'text-error-600',
    ],
  },
};
```

### Critical CSS
```typescript
// Extract critical CSS for above-the-fold content
// next.config.js
module.exports = {
  experimental: {
    optimizeCss: true, // Enable CSS optimization
  },
  
  // Inline critical CSS
  compiler: {
    styledComponents: true,
  },
};
```

## Styling Best Practices Checklist

### ✅ Design System
- [ ] Consistent color palette with CSS variables
- [ ] Typography scale that works across devices
- [ ] Spacing system based on rem units
- [ ] Component variants for different use cases
- [ ] Dark mode support throughout the application

### ✅ Responsive Design
- [ ] Mobile-first approach
- [ ] Proper breakpoint usage
- [ ] Flexible layouts with CSS Grid and Flexbox
- [ ] Responsive typography and spacing
- [ ] Touch-friendly interactive elements

### ✅ Performance
- [ ] Purge unused CSS in production
- [ ] Optimize font loading with display: swap
- [ ] Use CSS containment where appropriate
- [ ] Minimize layout shifts
- [ ] Critical CSS inlined for above-the-fold content

### ✅ Accessibility
- [ ] Sufficient color contrast ratios
- [ ] Focus indicators on all interactive elements
- [ ] Proper heading hierarchy
- [ ] Screen reader friendly class names
- [ ] Keyboard navigation support

### ✅ Maintainability
- [ ] Consistent naming conventions
- [ ] Component-based styling approach
- [ ] Utility-first methodology
- [ ] Well-documented custom components
- [ ] Organized CSS with proper layers

Remember: Great styling is invisible to users but creates an exceptional experience. Focus on consistency, accessibility, and performance while maintaining visual appeal.
