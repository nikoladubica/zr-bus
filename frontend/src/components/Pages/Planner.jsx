import PageHead from '../Elements/PageHead';
import PlannerView from '../Elements/Planner/PlannerView';

const Planner = () => {
    return (
        <>
            <PageHead
                title="Planer vožnje - ZR Bus, gradski prevoz Zrenjanin"
                description="Isplanirajte vožnju gradskim prevozom u Zrenjaninu od tačke A do tačke B."
                canonical="/planer"
            />
            <PlannerView />
        </>
    );
};

export default Planner;
