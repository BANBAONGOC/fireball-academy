/** Lấy câu báo lỗi dễ hiểu từ phản hồi của backend */
export const getErrorMessage = (err, fallback = 'Có lỗi xảy ra, vui lòng thử lại') => {
  if (!err?.response) {
    return 'Không kết nối được backend (http://localhost:8080). Hãy chắc chắn backend đang chạy.';
  }
  const data = err.response.data;
  if (data?.errors && Object.keys(data.errors).length) return Object.values(data.errors)[0];
  if (err.response.status === 403) return data?.message || 'Bạn không có quyền thực hiện thao tác này';
  return data?.message || fallback;
};
