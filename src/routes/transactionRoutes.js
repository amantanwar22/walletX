const { getTransactions, getTransaction, getTransactionSummary } = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/summary', getTransactionSummary);
router.get('/', getTransactions);
router.get('/:id', getTransaction);

module.exports = router;
