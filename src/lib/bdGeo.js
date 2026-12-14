export const BD_DIVISIONS = [
  "Dhaka",
  "Chattogram",
  "Rajshahi",
  "Khulna",
  "Sylhet",
  "Barishal",
  "Rangpur",
  "Mymensingh",
];

export const BD_DISTRICTS_BY_DIVISION = {
  Dhaka: ["Dhaka", "Gazipur", "Narayanganj", "Tangail", "Narsingdi", "Manikganj", "Munshiganj", "Faridpur", "Kishoreganj", "Gopalganj", "Madaripur", "Rajbari", "Shariatpur"],
  Chattogram: ["Chattogram", "Cox's Bazar", "Cumilla", "Feni", "Brahmanbaria", "Chandpur", "Noakhali", "Lakshmipur", "Rangamati", "Bandarban", "Khagrachhari"],
  Rajshahi: ["Rajshahi", "Bogura", "Pabna", "Sirajganj", "Natore", "Naogaon", "Chapainawabganj", "Joypurhat"],
  Khulna: ["Khulna", "Jashore", "Satkhira", "Kushtia", "Jhenaidah", "Bagerhat", "Magura", "Chuadanga", "Meherpur", "Narail"],
  Sylhet: ["Sylhet", "Moulvibazar", "Habiganj", "Sunamganj"],
  Barishal: ["Barishal", "Patuakhali", "Bhola", "Pirojpur", "Barguna", "Jhalokati"],
  Rangpur: ["Rangpur", "Dinajpur", "Gaibandha", "Kurigram", "Nilphamari", "Thakurgaon", "Lalmonirhat", "Panchagarh"],
  Mymensingh: ["Mymensingh", "Jamalpur", "Sherpur", "Netrokona"],
};

export const BD_UPAZILAS_BY_DISTRICT = {
  Dhaka: ["Banani", "Gulshan", "Dhanmondi", "Mirpur", "Uttara", "Mohammadpur", "Motijheel", "Badda", "Tejgaon", "Rampura", "Khilgaon", "Savar", "Dhamrai", "Keraniganj", "Dohar", "Nawabganj"],
  Gazipur: ["Gazipur Sadar", "Tongi", "Kaliakair", "Kaliganj", "Kapasia", "Sreepur"],
  Narayanganj: ["Narayanganj Sadar", "Fatullah", "Siddhirganj", "Rupganj", "Sonargaon", "Araihazar", "Bandar"],
  Chattogram: ["Kotwali", "Panchlaish", "Halishahar", "Agrabad", "Nasirabad", "Patenga", "Sitakunda", "Hathazari", "Patiya", "Anwara"],
  Sylhet: ["Sylhet Sadar", "Ambarkhana", "Zindabazar", "Beanibazar", "Golapganj", "Jaintiapur", "Fenchuganj"],
  Rajshahi: ["Boalia", "Motihar", "Rajpara", "Shah Makhdum", "Paba", "Bagha", "Charghat"],
  Khulna: ["Khulna Sadar", "Sonadanga", "Khalishpur", "Daulatpur", "Dumuria", "Batiaghata"],
  Barishal: ["Barishal Sadar", "Babuganj", "Bakerganj", "Banaripara", "Gournadi"],
  Rangpur: ["Rangpur Sadar", "Mithapukur", "Pirganj", "Badarganj", "Kaunia"],
  Mymensingh: ["Mymensingh Sadar", "Trishal", "Bhaluka", "Muktagachha", "Gafargaon"],
};

export function getDistrictsForDivision(division) {
  return BD_DISTRICTS_BY_DIVISION[division] || [];
}

export function getUpazilasForDistrict(district) {
  return BD_UPAZILAS_BY_DISTRICT[district] || [];
}
