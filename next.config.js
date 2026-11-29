// Le planning a déménagé dans le logiciel de la FFSS 41 :
// toutes les anciennes adresses renvoient vers la même page du nouveau site.
module.exports = {
  async redirects() {
    return [
      {
        source: '/:chemin*',
        destination: 'https://ffss41.vercel.app/:chemin*',
        permanent: false,
      },
    ];
  },
};
