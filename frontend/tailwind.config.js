/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'yt-bg': '#0f0f0f',
        'yt-surface': '#1a1a1a',
        'yt-hover': '#272727',
        'yt-border': '#303030',
        'yt-text': '#f1f1f1',
        'yt-text-secondary': '#aaa',
        'yt-red': '#ff0033',
        'yt-blue': '#3ea6ff',
      },
      fontFamily: {
        sans: ['Roboto', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
