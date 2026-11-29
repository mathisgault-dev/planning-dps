// Le planning a déménagé dans le logiciel des formations :
// toutes les anciennes adresses renvoient vers la même page du nouveau site.
module.exports = {
  async redirects() {
    return [
      {
        source: '/:chemin*',
        destination: 'https://gestion-formations-one.vercel.app/:chemin*',
        permanent: false,
      },
    ];
  },
};
