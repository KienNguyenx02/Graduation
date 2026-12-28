/* Nhận xác nhận tham dự từ thiệp mời và ghi vào Google Sheet này.
   Cài đặt: trong Sheet, mở Tiện ích mở rộng > Apps Script, dán toàn bộ file này, rồi
   Triển khai > Tùy chọn triển khai mới > Ứng dụng web
   (Thực thi dưới dạng: Tôi; Người có quyền truy cập: Bất kỳ ai). */
const SHEET_NAME = 'Xác nhận tham dự';
const HEADERS = ['Thời gian', 'Họ và tên', 'Tham dự', 'Số người', 'Lời chúc', 'Link mời của'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000); // Nhiều khách gửi cùng lúc vẫn không ghi đè nhau.
    const d = JSON.parse(e.postData.contents);
    const name = clean(d.name, 90);
    if (!name || typeof d.attending !== 'boolean') return reply({ ok: false });
    const guests = d.attending ? Math.min(10, Math.max(1, Number(d.guests) || 1)) : 0;

    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([new Date(), name, d.attending ? 'Có' : 'Không', guests, clean(d.wish, 600), clean(d.invitedAs, 90)]);
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

// Mở link bằng trình duyệt để kiểm tra script đã chạy.
function doGet() {
  return reply({ ok: true, message: 'Sẵn sàng nhận xác nhận tham dự' });
}

// Nội dung bắt đầu bằng = + - @ được ghi thành chữ, không chạy như công thức.
function clean(value, max) {
  const text = String(value || '').trim().slice(0, max);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
