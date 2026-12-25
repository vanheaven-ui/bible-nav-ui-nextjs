const PageBackground = () => (
  <>
    <div
      className="absolute inset-0 -z-20 bg-cover bg-center"
      style={{ backgroundImage: "url('/images/parchment-bg.webp')" }}
    />
    <div className="absolute inset-0 -z-10 bg-parchment/85" />
  </>
);

export default PageBackground;
