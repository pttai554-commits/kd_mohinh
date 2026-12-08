// Dữ liệu mẫu — mô hình thực tế của quầy
const CONFIG = {
  wagePerDay: 200000,        // 200.000đ/ngày/người
  shiftStart: "02:00", shiftEnd: "11:00",
  lateFinePerMinute: 5000,   // 5.000đ/phút đi muộn
  pigPricePerKg: 60000,      // lợn hơi ~60.000đ/kg
  meatYield: 0.7,            // tỉ lệ ra thịt 70%
  sheetUrl: "https://docs.google.com/spreadsheets/d/1-ydy6XpKqlyhJojJN73k-lgsyzZgWP1ihfTdHRvhH00/edit?gid=0#gid=0",
  // Thanh toán — thông tin đúng trên ảnh VietQR của chủ quầy, không tự sửa số tài khoản
  payment: {
    methods: ["Tiền mặt", "Chuyển khoản"],
    bankName: "Ngân hàng TMCP Bảo Việt",
    bankShort: "BAOVIET Bank",
    accountName: "PHUNG TAN TAI",
    accountNumber: "0251009927007",
    qrImage: "assets/ma-vietqr.png",
    qrNote: "Khách quét mã VietQR bằng app ngân hàng để tự chuyển khoản. Khi ghi đơn, chọn hình thức Chuyển khoản nếu khách đã quét mã."
  }
};
const STAFF = [
  { id: "NV01", name: "Hùng", role: "Quản lý + lấy hàng / mổ thịt" },
  { id: "NV02", name: "Đức",  role: "Pha lóc thịt" },
  { id: "NV03", name: "Lan",  role: "Bán tại chợ" },
  { id: "NV04", name: "Mai",  role: "Bán tại nhà + giao hàng" }
];
const PRODUCTS = [
  { name: "Thịt ba chỉ", price: 165000 },
  { name: "Thịt nạc vai", price: 145000 },
  { name: "Thịt mông", price: 135000 },
  { name: "Sườn non", price: 175000 },
  { name: "Thịt xay", price: 140000 },
  { name: "Chân giò", price: 120000 },
  { name: "Thịt thăn", price: 155000 },
  { name: "Xương ống", price: 60000 }
];
// Đơn mẫu 1 ngày (giờ vào/ra, 2 điểm bán, 2 hình thức thanh toán) — dữ liệu khởi tạo, sửa/xóa được
function seedSales(today) {
  const rows = [
    ["06:05","06:18","Tại chợ","Thịt ba chỉ",12,"Lan","Tiền mặt"],
    ["06:20","06:31","Tại chợ","Sườn non",10,"Lan","Chuyển khoản"],
    ["06:40","07:02","Tại nhà","Thịt nạc vai",15,"Mai","Tiền mặt"],
    ["07:10","07:19","Tại chợ","Thịt mông",18,"Lan","Tiền mặt"],
    ["07:25","07:44","Tại nhà","Thịt xay",14,"Mai","Chuyển khoản"],
    ["08:00","08:12","Tại chợ","Chân giò",16,"Lan","Tiền mặt"],
    ["08:15","08:29","Tại nhà","Thịt ba chỉ",20,"Mai","Chuyển khoản"],
    ["08:40","08:53","Tại chợ","Thịt thăn",15,"Lan","Tiền mặt"],
    ["09:05","09:21","Tại nhà","Sườn non",18,"Mai","Tiền mặt"],
    ["09:30","09:42","Tại chợ","Thịt nạc vai",22,"Lan","Chuyển khoản"],
    ["09:50","10:08","Tại nhà","Thịt mông",20,"Mai","Tiền mặt"],
    ["10:15","10:30","Tại chợ","Thịt xay",16,"Lan","Tiền mặt"],
    ["10:35","10:48","Tại nhà","Thịt ba chỉ",14,"Mai","Chuyển khoản"],
    ["10:50","11:00","Tại chợ","Xương ống",10,"Lan","Tiền mặt"]
  ];
  return rows.map((r,i)=>{
    const p = PRODUCTS.find(x=>x.name===r[3]);
    return { id:"S"+Date.now()+"_"+i, date:today, inTime:r[0], outTime:r[1],
      channel:r[2], product:r[3], kg:r[4], price:p.price, total:r[4]*p.price, seller:r[5],
      payment: r[6] || "Tiền mặt" };
  });
}
function seedDB() {
  const today = (typeof todayStr === 'function') ? todayStr() : fmtDateLocal(new Date());
  return {
    version: 2,
    sales: seedSales(today),
    pigs: [{ date: today, count: 4, liveKg: 400, price: CONFIG.pigPricePerKg }],
    attendance: STAFF.map((s,i)=>({ date: today, staffId: s.id,
      inTime: i===2 ? "02:10" : (i===1 ? "02:05" : "02:00"), outTime: "11:00",
      allowance: 0, bonus: 0, advance: 0 }))
  };
}
