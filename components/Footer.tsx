import React from 'react';

const Footer = () => (
  <footer className="w-full bg-black bg-blue-spotlight py-8 px-4 text-center">
    <div className="max-w-2xl mx-auto">
      <p
        className="text-lg md:text-xl font-semibold text-white transition-shadow duration-300 hover:shadow-[0_0_16px_2px_rgba(0,76,255,0.3)] hover:text-blue-200 mb-2"
      >
        Thank you for visiting AlgoMate — where coders connect and grow together.
      </p>
      <p className="text-sm text-gray-400">
        Made with <span className="text-red-400">❤️</span> by Rajiv
      </p>
    </div>
  </footer>
);

export default Footer; 