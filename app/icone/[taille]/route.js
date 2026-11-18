import { ImageResponse } from 'next/og';

// Icône de l'appli dessinée en code : /icone/180, /icone/192, /icone/512
export async function GET(request, { params }) {
  const { taille } = await params;
  let t = parseInt(taille, 10);
  if (![180, 192, 512].includes(t)) t = 192;

  const rond = Math.round(t * 0.34);
  const barreLongue = Math.round(rond * 0.62);
  const barreEpaisse = Math.round(rond * 0.2);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0b3d91',
        }}
      >
        {/* Rond blanc avec croix rouge */}
        <div
          style={{
            width: rond,
            height: rond,
            borderRadius: rond,
            background: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            marginBottom: Math.round(t * 0.03),
          }}
        >
          <div
            style={{
              position: 'absolute',
              width: barreEpaisse,
              height: barreLongue,
              background: '#d62828',
              borderRadius: Math.round(t * 0.01),
            }}
          />
          <div
            style={{
              position: 'absolute',
              width: barreLongue,
              height: barreEpaisse,
              background: '#d62828',
              borderRadius: Math.round(t * 0.01),
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            fontSize: Math.round(t * 0.2),
            fontWeight: 700,
            color: 'white',
            lineHeight: 1,
          }}
        >
          41
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: Math.round(t * 0.075),
            color: 'white',
            opacity: 0.85,
            letterSpacing: Math.round(t * 0.005),
            marginTop: Math.round(t * 0.015),
          }}
        >
          PLANNING
        </div>
      </div>
    ),
    { width: t, height: t }
  );
}
