package com.habitfuel.app.di

import android.content.Context
import androidx.room.Room
import com.habitfuel.app.data.local.HabitFuelDatabase
import com.habitfuel.app.data.local.dao.*
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): HabitFuelDatabase =
        Room.databaseBuilder(
            context,
            HabitFuelDatabase::class.java,
            HabitFuelDatabase.DATABASE_NAME
        )
            .fallbackToDestructiveMigration()
            .build()

    @Provides fun provideUserDao(db: HabitFuelDatabase): UserDao = db.userDao()
    @Provides fun provideHabitDao(db: HabitFuelDatabase): HabitDao = db.habitDao()
    @Provides fun provideNutritionDao(db: HabitFuelDatabase): NutritionDao = db.nutritionDao()
    @Provides fun provideHydrationDao(db: HabitFuelDatabase): HydrationDao = db.hydrationDao()
    @Provides fun provideWorkoutDao(db: HabitFuelDatabase): WorkoutDao = db.workoutDao()
    @Provides fun provideAchievementDao(db: HabitFuelDatabase): AchievementDao = db.achievementDao()
    @Provides fun provideReminderDao(db: HabitFuelDatabase): ReminderDao = db.reminderDao()
    @Provides fun provideSubscriptionDao(db: HabitFuelDatabase): SubscriptionDao = db.subscriptionDao()
}
