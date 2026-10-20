/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: { extend: { colors: { brand: "#EC5E27", milk: "#FDFDF1", ink: "#23211F" }, boxShadow: { soft: "0 20px 60px rgba(56, 43, 34, 0.08)" } } },
  plugins: []
};
