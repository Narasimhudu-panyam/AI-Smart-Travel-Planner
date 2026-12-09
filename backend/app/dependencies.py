from app.config import get_settings
from app.services.database import MongoDatabase, TravelRepository

settings = get_settings()
database = MongoDatabase(settings)
repository = TravelRepository(database)
