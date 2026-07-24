import { Components, Theme } from "@mui/material/styles";

export const components: Components<Theme> = {
  // Button overrides
  MuiButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        textTransform: "none",
        fontWeight: 500,
        borderRadius: 8,
        fontSize: "16px",
        // [theme.breakpoints.up("sm")]: {
        //   padding: "8px 16px",
        //   minHeight: "30px",
        // },
      }),
      disableElevation: {
        boxShadow: "none",
        "&:hover": {
          boxShadow: "none",
        },
      },
      containedPrimary: {
        boxShadow: "0 2px 4px rgba(25, 118, 210, 0.25)",
        "&:hover": {
          boxShadow: "0 4px 8px rgba(25, 118, 210, 0.35)",
        },
      },
    },
  },

  // Card overrides
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 12,
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
        transition: "box-shadow 0.3s ease",
        "&:hover": {
          boxShadow: "0 4px 16px rgba(0, 0, 0, 0.15)",
        },
        [theme.breakpoints.down("sm")]: {
          borderRadius: 8,
          boxShadow: "0 1px 4px rgba(0, 0, 0, 0.08)",
        },
      }),
    },
  },

  // DataGrid overrides (commented out until @mui/x-data-grid is properly configured)
  // MuiDataGrid: {
  //   styleOverrides: {
  //     root: {
  //       border: 'none',
  //       borderRadius: 12,
  //       '& .MuiDataGrid-columnHeaders': {
  //         backgroundColor: '#f8f9fa',
  //         borderRadius: '12px 12px 0 0',
  //       },
  //       '& .MuiDataGrid-cell': {
  //         borderColor: '#e0e0e0',
  //       },
  //     },
  //   },
  // },

  // TextField overrides
  MuiTextField: {
    defaultProps: {
      variant: "outlined",
      size: "medium",
    },
    styleOverrides: {
      root: ({ theme }) => ({
        "& .MuiOutlinedInput-root": {
          borderRadius: 8,
          fontSize: "16px",
          [theme.breakpoints.down("sm")]: {
            fontSize: "14px",
            "& .MuiOutlinedInput-input": {
              padding: "12px 14px",
            },
          },
          [theme.breakpoints.up("md")]: {
            fontSize: "16px",
          },
        },
        "& .MuiInputLabel-root": {
          fontSize: "16px",
          [theme.breakpoints.down("sm")]: {
            fontSize: "14px",
          },
        },
      }),
    },
  },

  // AppBar overrides
  MuiAppBar: {
    styleOverrides: {
      root: ({ theme }) => ({
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.1)",
        backgroundColor: "#ffffff",
        color: "#333333",
        [theme.breakpoints.down("sm")]: {
          minHeight: "56px",
        },
        [theme.breakpoints.up("sm")]: {
          minHeight: "64px",
        },
      }),
    },
  },

  // Toolbar overrides
  MuiToolbar: {
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          minHeight: "56px",
          paddingLeft: theme.spacing(1),
          paddingRight: theme.spacing(1),
        },
        [theme.breakpoints.up("sm")]: {
          minHeight: "64px",
          paddingLeft: theme.spacing(2),
          paddingRight: theme.spacing(2),
        },
      }),
    },
  },

  // Typography overrides
  MuiTypography: {
    styleOverrides: {
      h1: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "2rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "3rem",
        },
      }),
      h2: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "1.75rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "2.5rem",
        },
      }),
      h3: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "1.5rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "2rem",
        },
      }),
      h4: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "1.25rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "1.75rem",
        },
      }),
      h5: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "1.125rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "1.5rem",
        },
      }),
      h6: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "1rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "1.25rem",
        },
      }),
      body1: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "0.875rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "1rem",
        },
      }),
      body2: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "0.8125rem",
        },
        [theme.breakpoints.up("md")]: {
          fontSize: "0.875rem",
        },
      }),
    },
  },

  // Chip overrides
  MuiChip: {
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "0.75rem",
          height: "24px",
        },
      }),
      sizeSmall: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          fontSize: "0.6875rem",
          height: "20px",
        },
      }),
    },
  },

  // IconButton overrides
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          padding: "6px",
        },
        [theme.breakpoints.up("sm")]: {
          padding: "8px",
        },
      }),
      sizeSmall: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          padding: "4px",
        },
      }),
      sizeLarge: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          padding: "8px",
        },
        [theme.breakpoints.up("sm")]: {
          padding: "12px",
        },
      }),
    },
  },

  // Dialog overrides
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 12,
        [theme.breakpoints.down("sm")]: {
          margin: "16px",
          maxHeight: "calc(100% - 32px)",
          borderRadius: 8,
        },
        [theme.breakpoints.up("sm")]: {
          margin: "32px",
        },
        overflowY: "unset",
      }),
    },
  },

  // Drawer overrides
  MuiDrawer: {
    styleOverrides: {
      paper: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          width: "85%",
          maxWidth: "300px",
        },
      }),
    },
  },

  // Container overrides
  MuiContainer: {
    styleOverrides: {
      root: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          paddingLeft: theme.spacing(2),
          paddingRight: theme.spacing(2),
        },
        [theme.breakpoints.up("sm")]: {
          paddingLeft: theme.spacing(3),
          paddingRight: theme.spacing(3),
        },
      }),
    },
  },
};
