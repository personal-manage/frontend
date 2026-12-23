import { koKR as coreKoKR } from '@mui/material/locale';
import { createTheme, type Theme } from '@mui/material/styles';
import { koKR as dataGridKoKR } from '@mui/x-data-grid/locales';
import { koKR as datePickersKoKR } from '@mui/x-date-pickers/locales';
import type {} from '@mui/x-date-pickers/themeAugmentation';

// 화면의 색, 글자, 크기의 원본이다. 값을 바꾸면 DESIGN.md도 같은 커밋에서 고친다.

interface CustomColors {
  primaryActive: string;
  primarySoft: string;
  surfaceMuted: string;
  errorSoft: string;
  warningSoft: string;
  lineNav: string;
  lineStrong: string;
  chartGrid: string;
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

const inputFrame = ({ palette }: Theme, outline: string) => ({
  height: 38,
  [`&:hover ${outline}`]: { borderColor: palette.text.secondary },
  [`&.Mui-focused ${outline}`]: { borderColor: palette.primary.main },
  [`&.Mui-error ${outline}`]: { borderColor: palette.error.main },
  '&.Mui-disabled': { backgroundColor: palette.action.disabledBackground },
  [`&.Mui-disabled ${outline}`]: { borderColor: palette.divider },
  [narrow]: { height: 42 },
});
const inputOutline = ({ palette }: Theme) => ({
  top: 0,
  borderColor: palette.lineStrong,
  '& legend': { display: 'none' },
});

const choiceMark = ({ theme }: { theme: Theme }) => ({
  padding: 0,
  color: theme.palette.lineStrong,
  '&:hover': { backgroundColor: 'transparent' },
  '&.Mui-focusVisible': theme.applyFocusVisible('outset'),
});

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
      surfaceMuted: '#f5f7f6',
      errorSoft: '#fff5ed',
      warningSoft: '#fffae3',
      lineNav: '#b9c3c1',
      lineStrong: '#808b89',
      chartGrid: '#f1f3f3',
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
      body2: { fontSize: 13, fontWeight: 500, lineHeight: '20px', letterSpacing: 0 },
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
          // 입력란 안 오른쪽 끝에 놓는 버튼
          edgeEnd: { marginRight: 2 },
        },
      },
      // 도구처럼 붙어 있는 버튼. 고른 것만 옅은 바탕을 준다.
      MuiToggleButtonGroup: {
        styleOverrides: { root: { gap: 2, [narrow]: { '& > button': { flex: 1, padding: 0 } } } },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            ...theme.typography.body2,
            height: 30,
            padding: '0 9px',
            border: 0,
            whiteSpace: 'nowrap',
            color: theme.palette.text.secondary,
            // 묶음의 첫째와 끝만 둥근 것을 모두 둥글게 한다.
            '&&': { margin: 0, borderRadius: theme.shape.borderRadius },
            '&:hover': {
              color: theme.palette.text.primary,
              backgroundColor: theme.palette.surfaceMuted,
            },
            '&.Mui-selected, &.Mui-selected:hover': {
              color: theme.palette.primary.main,
              backgroundColor: theme.palette.primarySoft,
            },
            '&.Mui-disabled': {
              border: 0,
              color: theme.palette.text.disabled,
              backgroundColor: 'transparent',
              opacity: 0.6,
            },
            [narrow]: { height: 38 },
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
      MuiLink: {
        styleOverrides: { root: { textDecorationColor: 'currentcolor', textUnderlineOffset: 3 } },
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
            color: palette.text.primary,
            '&.Mui-focused': { color: palette.text.primary },
            '&.Mui-error': { color: palette.error.main },
          }),
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({
            ...inputFrame(theme, '.MuiOutlinedInput-notchedOutline'),
            '&.MuiInputBase-multiline': { height: 'auto', padding: '10px 12px', lineHeight: 1.6 },
            '& textarea.MuiOutlinedInput-input': { padding: 0 },
            '&.MuiInputBase-adornedEnd': { paddingRight: 10 },
          }),
          input: ({ theme: { palette } }) => ({
            padding: '0 10px',
            '&::placeholder': { color: palette.text.secondary, opacity: 1 },
          }),
          notchedOutline: ({ theme }) => inputOutline(theme),
        },
      },
      // 날짜 입력란은 MUI X가 따로 그리므로 위와 같은 모양을 한 번 더 준다.
      MuiPickersOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({
            ...inputFrame(theme, '.MuiPickersOutlinedInput-notchedOutline'),
            padding: '0 0 0 10px',
            fontVariantNumeric: 'tabular-nums',
          }),
          notchedOutline: ({ theme }) => inputOutline(theme),
        },
      },
      MuiPickersInputBase: {
        styleOverrides: {
          // 비어 있을 때 보이는 형식(YYYY-MM-DD)도 예시 글자의 색을 쓴다.
          sectionsContainer: ({ theme: { palette } }) => ({
            variants: [
              {
                props: { isFieldValueEmpty: true },
                style: { color: palette.text.secondary, opacity: 1 },
              },
            ],
          }),
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: ({ theme: { typography } }) => ({
            ...typography.caption,
            display: 'flex',
            gap: 4,
            margin: '3px 0 0',
            '& .MuiSvgIcon-root': { marginTop: 2 },
          }),
        },
      },
      MuiInputAdornment: {
        styleOverrides: {
          root: ({ theme: { palette } }) => ({
            color: palette.text.secondary,
            '& .MuiTypography-root': { color: 'inherit' },
          }),
          // 입력란의 안쪽 여백이 있으므로 단위를 숫자 쪽으로 당긴다.
          positionEnd: { marginLeft: -4 },
        },
      },
      MuiFormLabel: {
        styleOverrides: {
          root: ({ theme: { palette, typography } }) => ({
            ...typography.body2,
            color: palette.text.primary,
            '&.Mui-focused': { color: palette.text.primary },
            '&.Mui-error': { color: palette.error.main },
          }),
        },
      },
      MuiFormGroup: { styleOverrides: { row: { columnGap: 18 } } },
      MuiFormControlLabel: {
        styleOverrides: {
          root: { gap: 7, minHeight: 32, margin: 0, [narrow]: { minHeight: 40 } },
        },
      },
      MuiRadio: { styleOverrides: { root: choiceMark } },
      MuiCheckbox: { styleOverrides: { root: choiceMark } },
      MuiTabs: { styleOverrides: { root: { minHeight: 34, marginBottom: -1 } } },
      MuiTab: {
        styleOverrides: {
          root: ({ theme }) => ({
            ...theme.typography.body2,
            minWidth: 0,
            minHeight: 34,
            padding: '0 12px',
            '&:hover': { color: theme.palette.text.primary },
            '&.Mui-selected': { color: theme.palette.primary.main },
            '&.Mui-focusVisible': theme.applyFocusVisible('inset'),
          }),
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: ({ theme: { palette } }) => ({
            padding: '9px 14px',
            border: '1px solid',
            '&.MuiAlert-colorError': {
              color: palette.error.main,
              backgroundColor: palette.errorSoft,
              '& .MuiAlertTitle-root': { color: palette.error.main },
            },
            '&.MuiAlert-colorWarning': {
              color: palette.warning.main,
              backgroundColor: palette.warningSoft,
              '& .MuiAlertTitle-root': { color: palette.warning.main },
            },
            '&.MuiAlert-colorInfo': {
              color: palette.text.secondary,
              backgroundColor: palette.surfaceMuted,
            },
            '& .MuiAlert-icon': {
              marginRight: 10,
              padding: '2px 0 0',
              fontSize: 18,
              opacity: 1,
              color: 'inherit',
            },
          }),
          message: ({ theme: { palette, typography } }) => ({
            ...typography.body1,
            padding: 0,
            color: palette.text.primary,
          }),
        },
      },
      MuiAlertTitle: {
        styleOverrides: {
          root: ({ theme: { typography } }) => ({ ...typography.h3, margin: 0 }),
        },
      },
      MuiDialog: { styleOverrides: { paper: { width: 400 } } },
      MuiDialogTitle: {
        styleOverrides: {
          root: ({ theme: { typography } }) => ({ ...typography.h2, padding: '20px 24px 8px' }),
        },
      },
      MuiDialogContentText: {
        styleOverrides: { root: ({ theme: { palette } }) => ({ color: palette.text.primary }) },
      },
      MuiDialogActions: { styleOverrides: { root: { padding: '0 24px 20px' } } },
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
            fontWeight: 400,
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
          icon: ({ theme: { palette } }) => ({ color: palette.text.secondary }),
          ellipsis: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
        },
      },
    },
  },
  dataGridKoKR,
  datePickersKoKR,
  coreKoKR,
);
