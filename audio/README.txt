Chép file nhạc bạn có quyền sử dụng vào thư mục public/audio/ (không phải dist/audio/), đúng tên:
background.mp3 spin.mp3 suspense.mp3 tick.mp3 result.mp3 win.mp3 jackpot.mp3 applause.mp3 lose.mp3
background.mp3 là nhạc nền; các file còn lại là hiệu ứng. (tick.mp3 nên rất ngắn, dưới 0,1 giây.)
Khi chạy dev, tải lại trang. Khi đóng gói, chạy npm run build sau khi chép file; dist/ sẽ được tạo lại từ public/.
