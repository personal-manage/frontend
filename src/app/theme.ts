import { koKR as coreKoKR } from '@mui/material/locale';
import { createTheme } from '@mui/material/styles';
import { koKR as dataGridKoKR } from '@mui/x-data-grid/locales';
import { koKR as datePickersKoKR } from '@mui/x-date-pickers/locales';

// 색과 글꼴은 첫 화면의 디자인 방향을 정할 때 채운다.
export const theme = createTheme(
  { palette: { mode: 'light' } },
  dataGridKoKR,
  datePickersKoKR,
  coreKoKR,
);
