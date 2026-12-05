Feature: Stale result guard
  Each requirement of SPEC.md has exactly one scenario, tagged with its id.

  @SRG-001
  Scenario: A guard is made by one call and hands out checks
    Given a guard made by createLatestGuard()
    When next() is called
    Then the guard has only the method next
    And next() returned a function
    And calling that function returns a boolean

  @SRG-002
  Scenario: A check stays true while nothing newer started
    Given a guard and one call to next()
    When its check is asked 10 times
    Then every answer is true

  @SRG-003
  Scenario: Only the newest check is true
    Given a guard and 1000 calls to next()
    When every check is asked
    Then exactly one check is true and it is the last one
    And the first check stays false when asked 5 more times

  @SRG-004
  Scenario: The older call finishes last and is dropped
    Given call A started and then call B started on the same guard
    When B finishes and then A finishes, with a value and again with an error
    Then only B's value was shown
    And A's check says A is stale in both cases

  @SRG-005
  Scenario: A next() with no work makes the call in flight stale
    Given a call in flight on a guard
    When next() is called and its check is ignored
    And the call in flight finishes
    Then nothing was shown

  @SRG-006
  Scenario: Guards do not affect each other
    Given guard 1 with one check and guard 2
    When next() is called twice on guard 2
    Then the check of guard 1 is still true

  @SRG-007
  Scenario: No dependencies, plain modules, typings
    Given the reference package.json and the typings file
    When they are read
    Then package.json lists no dependencies
    And the typings declare createLatestGuard, LatestGuard and IsLatest
