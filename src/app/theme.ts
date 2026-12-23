import { koKR as coreKoKR } from '@mui/material/locale';
import { createTheme } from '@mui/material/styles';
import { koKR as dataGridKoKR } from '@mui/x-data-grid/locales';
import { koKR as datePickersKoKR } from '@mui/x-date-pickers/locales';

// 화면의 색, 글자, 크기의 원본이다. 값을 바꾸면 DESIGN.md도 같은 커밋에서 고친다.

interface CustomColors {
  primaryActive: string;
  primarySoft: string;
  lineNav: string;
  lineStrong: string;
  gain: string;
  loss: string;
  flat: string;
}

declare module '@mui/material/styles' {
  interface Palette extends CustomColors {}
  interface PaletteOptions extends CustomColors {}
}

// down('md')는 800px 이하, down('lg')는 1100px 이하다.
const { breakpoints } = createTheme({
  breakpoints: { values: { xs: 0, sm: 600, md: 801, lg: 1101, xl: 1536 } },
});
const narrow = breakpoints.down('md');

export const theme = createTheme(
  {
    breakpoints,
    palette: {
      mode: 'light',
      primary: { main: '#0a625d', dark: '#074c48', contrastText: '#ffffff' },
      error: { main: '#984300' },
      warning: { main: '#6f5600' },
      background: { default: '#ffffff', paper: '#ffffff' },
      text: { primary: '#17201f', secondary: '#586361', disabled: '#747e7c' },
      divider: '#dee3e2',
      action: {
        hover: '#f6f9f8',
        selected: '#eef4f3',
        disabled: '#747e7c',
        disabledBackground: '#eceeee',
      },
      primaryActive: '#053b38',
      primarySoft: '#e3f0ee',
      lineNav: '#b9c3c1',
      lineStrong: '#808b89',
      gain: '#c81e34',
      loss: '#1f4fd1',
      flat: '#5c5f62',
    },
    shape: { borderRadius: 4 },
    typography: {
      fontFamily:
        "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
      fontWeightBold: 600,
      h1: {
        fontSize: 22,
        fontWeight: 600,
        lineHeight: 1.35,
        letterSpacing: '-0.01em',
        [narrow]: { fontSize: 20 },
      },
      h2: { fontSize: 17, fontWeight: 600, lineHeight: 1.4, letterSpacing: 0 },
      h3: { fontSize: 15, fontWeight: 600, lineHeight: 1.5, letterSpacing: 0 },
      h4: { fontSize: 19, fontWeight: 600, lineHeight: 1.4, letterSpacing: 0 },
      body1: { fontSize: 15, lineHeight: 1.5, letterSpacing: 0 },
      body2: { fontSize: 13, lineHeight: '20px', letterSpacing: 0 },
      button: {
        fontSize: 14,
        fontWeight: 500,
        lineHeight: 1.2,
        letterSpacing: 0,
        textTransform: 'none',
      },
      caption: { fontSize: 12, lineHeight: '18px', letterSpacing: 0 },
    },
    transitions: { duration: { short: 150, enteringScreen: 200, leavingScreen: 200 } },
    motion: { reducedMotion: 'system' },
    focusVisible: true,
    components: {
      MuiCssBaseline: {
        styleOverrides: ({ palette }) => ({
          html: { scrollbarColor: `${palette.lineStrong} transparent` },
          body: {
            wordBreak: 'keep-all',
            overflowWrap: 'anywhere',
            accentColor: palette.primary.main,
            caretColor: palette.primary.main,
          },
          '::selection': {
            backgroundColor: palette.primary.main,
            color: palette.primary.contrastText,
          },
          ':focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
        }),
      },
      MuiSvgIcon: {
        styleOverrides: { fontSizeMedium: { fontSize: 18 }, fontSizeSmall: { fontSize: 14 } },
      },
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            height: 38,
            minWidth: 0,
            padding: '0 14px',
            whiteSpace: 'nowrap',
            [narrow]: { height: 42 },
            variants: [
              {
                props: { size: 'small' },
                style: { height: 30, padding: '0 10px', fontSize: 13, [narrow]: { height: 38 } },
              },
            ],
          },
          contained: ({ theme: { palette } }) => ({
            paddingInline: 18,
            '&:active': { backgroundColor: palette.primaryActive },
          }),
          outlined: ({ theme: { palette } }) => ({
            color: palette.text.primary,
            borderColor: palette.lineStrong,
            backgroundColor: palette.background.paper,
            '&:hover': {
              color: palette.primary.main,
              borderColor: palette.primary.main,
              backgroundColor: palette.primarySoft,
            },
            '&:active': { color: palette.primaryActive, borderColor: palette.primaryActive },
            '&.Mui-disabled': { borderColor: palette.divider },
          }),
          text: ({ theme: { palette } }) => ({
            '&:hover': { backgroundColor: palette.primarySoft },
            '&:active': { color: palette.primaryActive },
          }),
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: ({ theme: { palette, shape } }) => ({
            width: 30,
            height: 30,
            padding: 0,
            borderRadius: shape.borderRadius,
            color: palette.text.secondary,
            '&:hover': { color: palette.primary.main, backgroundColor: palette.primarySoft },
            [narrow]: { width: 40, height: 40 },
          }),
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            height: 36,
            gap: 10,
            padding: '0 12px',
            borderRadius: theme.shape.borderRadius,
            '&.Mui-focusVisible': theme.applyFocusVisible('outset'),
            '&[aria-current="page"]': {
              color: theme.palette.primary.main,
              fontWeight: 600,
              backgroundColor: theme.palette.action.selected,
            },
            [narrow]: { height: 44 },
          }),
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: ({ theme: { palette } }) => ({ height: 2, backgroundColor: palette.primarySoft }),
        },
      },
      // 이름을 테두리에 걸치지 않고 입력란 위에 둔다.
      MuiInputLabel: {
        defaultProps: { shrink: true },
        styleOverrides: {
          root: ({ theme: { palette, typography } }) => ({
            ...typography.body2,
            position: 'static',
            transform: 'none',
            marginBottom: 4,
            fontWeight: 500,
            color: palette.text.primary,
            '&.Mui-focused': { color: palette.text.primary },
            '&.Mui-error': { color: palette.error.main },
          }),
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme: { palette } }) => ({
            height: 38,
            '&.MuiInputBase-multiline': { height: 'auto', padding: '10px 12px', lineHeight: 1.6 },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: palette.text.secondary },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: palette.primary.main },
            '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: palette.error.main },
            '&.Mui-disabled': { backgroundColor: palette.action.disabledBackground },
            '&.Mui-disabled .MuiOutlinedInput-notchedOutline': { borderColor: palette.divider },
            [narrow]: { height: 42 },
          }),
          input: ({ theme: { palette } }) => ({
            padding: '0 10px',
            '&::placeholder': { color: palette.text.secondary, opacity: 1 },
            '&.MuiInputBase-inputMultiline': { padding: 0 },
          }),
          notchedOutline: ({ theme: { palette } }) => ({
            top: 0,
            borderColor: palette.lineStrong,
            '& legend': { display: 'none' },
          }),
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: ({ theme: { typography } }) => ({ ...typography.caption, margin: '3px 0 0' }),
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: ({ theme: { palette, typography } }) => ({
            ...typography.body1,
            height: 44,
            padding: '4px 12px',
            borderBottom: `1px solid ${palette.divider}`,
            [narrow]: { height: 52, padding: 8 },
            '&:first-of-type': { paddingLeft: 0 },
            '&:last-of-type': { paddingRight: 0 },
          }),
          head: ({ theme: { palette, typography } }) => ({
            ...typography.body2,
            height: 38,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            color: palette.text.secondary,
            borderTop: `1px solid ${palette.text.primary}`,
            borderBottomColor: palette.lineStrong,
            [narrow]: { height: 38 },
          }),
        },
      },
      MuiPagination: { defaultProps: { shape: 'rounded' } },
      MuiPaginationItem: {
        styleOverrides: {
          root: ({ theme: { palette } }) => ({
            minWidth: 30,
            height: 30,
            margin: '0 1px',
            border: '1px solid transparent',
            fontVariantNumeric: 'tabular-nums',
            '&:hover': { backgroundColor: palette.primarySoft },
            '&.Mui-selected, &.Mui-selected:hover': {
              color: palette.primary.main,
              fontWeight: 600,
              borderColor: palette.primary.main,
              backgroundColor: 'transparent',
            },
            [narrow]: { minWidth: 40, height: 40 },
          }),
        },
      },
    },
  },
  dataGridKoKR,
  datePickersKoKR,
  coreKoKR,
);
