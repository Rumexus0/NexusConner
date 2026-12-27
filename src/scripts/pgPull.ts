import { pullAllDbsFromPg, closePgSnapshotPool } from '../handlers/pgSnapshot';

(async () => {
    try {
        await pullAllDbsFromPg();
    } finally {
        await closePgSnapshotPool();
    }
})();
