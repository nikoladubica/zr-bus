import { Component } from 'react';

import MapFailed from './MapFailed';

// Without it a map error would unmount the whole app, not just the map.
class MapBoundary extends Component {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        return this.state.failed ? <MapFailed /> : this.props.children;
    }
}

export default MapBoundary;
