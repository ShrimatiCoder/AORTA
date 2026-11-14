-- Migration: 20261114000000_profile_extended_fields.sql
-- Description: Add soft skills, achievements and career goals to profiles (M5)

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS soft_skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS achievements TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS career_goals TEXT NOT NULL DEFAULT '';
