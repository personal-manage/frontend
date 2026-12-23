import ErrorIcon from '@mui/icons-material/ErrorOutlineOutlined';

/** 입력란 아래의 `helperText`에 넣는 오류 문구. */
export function ErrorMessage({ text }: { text?: string }) {
  return (
    <>
      <ErrorIcon fontSize="small" />
      {text}
    </>
  );
}
