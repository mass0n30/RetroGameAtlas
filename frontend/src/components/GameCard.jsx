import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader } from 'lucide-react';
import { CardSkeleton } from './Skeleton';

function GameCard(props) {

   const [loading, setLoading] = useState(true);
   // eslint-disable-next-line react/prop-types
   const {gameId, gameIgdbId, coverUrl, index, mount, setMount} = props;

  //spinner upon mount with delay
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    return () => clearTimeout(timer); 
  } ,[loading, setLoading]);

   //setting mount to keep loader cards upon nav back
   const navigate = useNavigate();

   const handleNavigate = () => {
      navigate(`/home/details/${gameIgdbId}` );
      setMount(false);
   }

   const baseCover = coverUrl?.replace('.jpg', '.webp');
   const retinaCover = baseCover?.replace('t_cover_big', 't_cover_big_2x');
   
   return (


    <>
      <div style={mount ? { animationDelay: `${index * 0.12}s` }: {}} disabled>
      { loading ? (
         <CardSkeleton/>
      ) : (
      <button
      onClick={() => handleNavigate()}
      style={mount ? { animationDelay: `${index * 0.24}s` } : {}}
      >
      <div>
         <img
            src={baseCover}
            srcSet={`${baseCover} 1x, ${retinaCover} 2x`}
            width={264}
            height={374}
            loading="lazy"
            decoding="async"
            alt={'Unavailable Cover?'}
         />
      </div>
      </button>
      )}
      </div>
   </>
   );
}

export default GameCard;